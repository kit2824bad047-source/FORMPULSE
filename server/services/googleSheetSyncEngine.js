const GoogleSheetConnection = require('../models/GoogleSheetConnection');
const StudentSheetTracking = require('../models/StudentSheetTracking');
const { fetchSheetData } = require('./googleSheetsService');
const { analyzeHeaders, analyzeStudentRow, detectHeaderRow } = require('./sheetAnalyzer');

/**
 * Synchronizes a Google Sheet configuration with the MongoDB database.
 * 
 * Safety Guarantee:
 * - If Google API or parsing fails, existing tracking records are NOT modified or marked incomplete.
 * - Records last successful sync, last failed sync, and error details on the connection.
 * - Uses efficient batch reads and bulk MongoDB operations.
 * - Automatically detects trackable fields without requiring manual configuration.
 * - Removed students are marked REMOVED_FROM_SOURCE (preserving history for audit).
 * 
 * @param {string} connectionId - The ID of the GoogleSheetConnection
 * @param {Object} [options] - Optional execution parameters (e.g. { force: true })
 * @returns {Promise<Object>} - A summary of the synchronization process
 */
const syncGoogleSheet = async (connectionId, options = {}) => {
  const connection = await GoogleSheetConnection.findById(connectionId);
  if (!connection) {
    throw new Error('Google Sheet connection not found');
  }

  // Scheduler & Sync rule: Only ACTIVE connections are allowed to synchronize.
  // ARCHIVED or DISCONNECTED connections must never be synchronized.
  if (connection.status && connection.status !== 'ACTIVE') {
    return { skipped: true, reason: `Connection status is ${connection.status}. Only ACTIVE connections can synchronize.` };
  }

  // Only synchronize if sync is enabled (unless explicitly forced by faculty)
  if (!connection.syncEnabled && !options.force) {
    return { skipped: true, reason: 'Sync is disabled for this connection' };
  }

  // Overlap prevention on the single connection level:
  // If already IN_PROGRESS within the last 3 minutes, skip to avoid duplicate concurrent syncs
  if (
    connection.lastSyncStatus === 'IN_PROGRESS' &&
    connection.updatedAt &&
    Date.now() - connection.updatedAt.getTime() < 3 * 60 * 1000 &&
    !options.force
  ) {
    return { skipped: true, reason: 'A sync job is already in progress for this connection' };
  }

  let diagnostics = null;

  try {
    // 1. Mark connection as IN_PROGRESS
    connection.lastSyncStatus = 'IN_PROGRESS';
    await connection.save();

    console.log('[GoogleSheets] Initial synchronization started');

    // 2. Fetch all rows in a single batch read from Google Sheets API
    const data = await fetchSheetData(connection.spreadsheetId, connection.selectedSheetName);
    
    if (!data || data.length < 2) {
      throw new Error(`Spreadsheet "${connection.selectedSheetName}" does not contain enough data (headers + at least 1 row required).`);
    }

    // 3. Read headers and build stable column definitions
    const { rowIndex: headerRowIndex } = detectHeaderRow(data);
    const originalHeaders = data[headerRowIndex];
    const columnDefinitions = [];
    const uniqueHeaders = [];
    
    let blankHeaderCount = 0;
    let duplicateHeaderCount = 0;

    const usedKeys = new Set();

    originalHeaders.forEach((h, i) => {
      let isBlank = (h === undefined || h === null || h.toString().trim() === '');
      if (isBlank) blankHeaderCount++;

      let originalHeader = isBlank ? "" : h.toString().trim();
      let baseName = isBlank ? `Unnamed_Column_${i + 1}` : originalHeader;
      let internalKey = baseName;
      
      if (usedKeys.has(internalKey)) {
        internalKey = `${baseName}__${i}`;
        duplicateHeaderCount++;
      }
      
      // Safety net just in case
      let counter = 1;
      while (usedKeys.has(internalKey)) {
        internalKey = `${baseName}__${i}_${counter}`;
        counter++;
      }
      
      usedKeys.add(internalKey);
      uniqueHeaders.push(internalKey);

      let dividend = i + 1;
      let columnLetter = '';
      while (dividend > 0) {
        let modulo = (dividend - 1) % 26;
        columnLetter = String.fromCharCode(65 + modulo) + columnLetter;
        dividend = Math.floor((dividend - modulo) / 26);
      }

      columnDefinitions.push({
        columnIndex: i,
        columnLetter: columnLetter,
        originalHeader: originalHeader,
        internalKey: internalKey
      });
    });

    diagnostics = {
      sourceSheetName: connection.spreadsheetName || connection.selectedSheetName,
      sourceTabName: connection.selectedSheetName,
      detectedColumnCount: uniqueHeaders.length,
      retrievedColumnCount: originalHeaders.length,
      detectedRowCount: data.length,
      retrievedRowCount: data.length,
      studentRowCount: 0,
      duplicateHeaderCount,
      blankHeaderCount,
      skippedRowCount: 0,
      synchronizationStatus: 'IN_PROGRESS',
      syncTimestamp: new Date(),
    };

    // Suspicious column drop detection
    if (
      connection.lastSyncDiagnostics && 
      connection.lastSyncDiagnostics.detectedColumnCount && 
      uniqueHeaders.length < connection.lastSyncDiagnostics.detectedColumnCount * 0.5
    ) {
      throw new Error(`Google Sheets validation failed: Suspicious column drop detected (from ${connection.lastSyncDiagnostics.detectedColumnCount} to ${uniqueHeaders.length}). Aborting.`);
    }

    // 4. Automatic header analysis & trackable fields detection
    // Do NOT use previously saved mappings. Analyze the current sheet headers directly.
    const analysis = analyzeHeaders(uniqueHeaders, {
      excludedColumns: connection.excludedColumns || []
    });

    const currentStudentIdColumn = analysis.studentIdColumn;
    const currentStudentNameColumn = analysis.studentNameColumn;
    const currentStudentEmailColumn = analysis.studentEmailColumn;
    const currentTrackableColumns = analysis.trackableColumns;

    // Add diagnostics for the analysis
    diagnostics.analysisSource = "current_sheet";
    diagnostics.detectedStudentIdentifierColumn = currentStudentIdColumn;
    diagnostics.detectedStudentNameColumn = currentStudentNameColumn;
    diagnostics.detectedStudentEmailColumn = currentStudentEmailColumn;
    diagnostics.detectedTrackableColumns = currentTrackableColumns;
    diagnostics.detectedExcludedColumns = connection.excludedColumns || [];

    const studentIdDef = columnDefinitions.find(c => c.internalKey === currentStudentIdColumn);
    if (!studentIdDef) {
      throw new Error(`ATTENTION_REQUIRED: No reliable student identifier found in the current sheet headers.`);
    }

    const summary = {
      connectionId: connection._id,
      spreadsheetName: connection.spreadsheetName || connection.selectedSheetName,
      trackableFields: currentTrackableColumns,
      totalTrackableFields: currentTrackableColumns.length,
      studentsProcessed: 0,
      completed: 0,
      partial: 0,
      notStarted: 0,
      invalid: 0,
      duplicates: 0,
      missingEmails: 0,
      overallCompletion: 0,
      skippedRowCount: 0,
    };

    const processedIdentifiers = new Set();
    const currentSyncVersion = Date.now();
    const bulkOps = [];
    let totalPercentageSum = 0;

    // 5. Process each student row
    for (let i = headerRowIndex + 1; i < data.length; i++) {
      let row = data[i];
      
      // Skip completely blank rows gracefully
      if (!row || row.length === 0 || row.every(cell => !cell || cell.toString().trim() === '')) {
        summary.skippedRowCount++;
        continue;
      }

      // Pad the row to the complete header/column count if trailing cells are missing
      while (row.length < originalHeaders.length) {
        row.push("");
      }

      // Preserve empty cells as "" consistently
      row = row.map(cell => (cell === undefined || cell === null) ? "" : cell);

      const rowNumber = i + 1; // 1-indexed for humans (row 1 is headers)

      // Analyze student row with centralized sheetAnalyzer
      const analyzed = analyzeStudentRow(row, columnDefinitions, {
        studentIdColumn: currentStudentIdColumn,
        studentNameColumn: currentStudentNameColumn,
        studentEmailColumn: currentStudentEmailColumn,
        trackableColumns: currentTrackableColumns
      });

      const isInvalid = !analyzed.studentIdentifier || analyzed.status === 'INVALID';
      const identifier = isInvalid ? `ROW_${rowNumber}_INVALID` : analyzed.studentIdentifier;

      // Handle duplicate Student IDs in the same sheet
      if (processedIdentifiers.has(identifier)) {
        summary.duplicates++;
        continue;
      }
      processedIdentifiers.add(identifier);

      if (isInvalid) {
        summary.invalid++;
      } else if (analyzed.status === 'COMPLETE') {
        summary.completed++;
      } else if (analyzed.status === 'PARTIAL') {
        summary.partial++;
      } else {
        summary.notStarted++;
      }

      if (!analyzed.studentEmail && !isInvalid) {
        summary.missingEmails++;
      }

      totalPercentageSum += (analyzed.completionPercentage || 0);

      // Queue bulk upsert operation for MongoDB
      bulkOps.push({
        updateOne: {
          filter: { connectionId: connection._id, studentIdentifier: identifier },
          update: {
            $set: {
              studentName: analyzed.studentName,
              studentEmail: analyzed.studentEmail,
              rowNumber,
              sourceRowNumber: rowNumber,
              completedFields: analyzed.completedFields,
              missingFields: analyzed.missingFields,
              fieldValues: analyzed.fieldValues,
              rawRowData: row.map((cellValue, colIndex) => {
                const colDef = columnDefinitions[colIndex];
                if (colDef) {
                  return {
                    columnIndex: colDef.columnIndex,
                    columnLetter: colDef.columnLetter,
                    header: colDef.originalHeader,
                    internalKey: colDef.internalKey,
                    value: cellValue
                  };
                }
                // Fallback for unexpected trailing cells beyond definitions
                return {
                  columnIndex: colIndex,
                  columnLetter: `EXT_${colIndex}`,
                  header: "",
                  internalKey: `Unnamed_Column_${colIndex + 1}`,
                  value: cellValue
                };
              }),
              completionPercentage: analyzed.completionPercentage,
              status: isInvalid ? 'INVALID' : analyzed.status,
              lastSyncedAt: new Date(),
              syncVersion: currentSyncVersion
            }
          },
          upsert: true
        }
      });
      
      summary.studentsProcessed++;
    }

    summary.totalStudents = summary.studentsProcessed;
    diagnostics.studentRowCount = summary.studentsProcessed;
    diagnostics.skippedRowCount = summary.skippedRowCount;

    // 6. Strict validation before destructive replace
    if (summary.studentsProcessed === 0) {
      throw new Error(`Google Sheets validation failed: No valid student rows could be mapped. The API response was unexpectedly empty or corrupted. Aborting to protect existing data.`);
    }

    if (
      connection.lastSyncDiagnostics && 
      connection.lastSyncDiagnostics.studentRowCount && 
      summary.studentsProcessed < connection.lastSyncDiagnostics.studentRowCount * 0.5
    ) {
      throw new Error(`Google Sheets validation failed: Suspicious student row drop detected (from ${connection.lastSyncDiagnostics.studentRowCount} to ${summary.studentsProcessed}). Aborting.`);
    }

    if (bulkOps.length === 0) {
      throw new Error(`Google Sheets validation failed: bulkOps array is empty despite processing rows. Aborting.`);
    }

    // 7. Execute batch write to MongoDB
    if (bulkOps.length > 0) {
      await StudentSheetTracking.bulkWrite(bulkOps, { ordered: false });
    }

    // 8. Handle students removed from the sheet (Section 20)
    // Do NOT delete historical data. Mark as REMOVED_FROM_SOURCE.
    await StudentSheetTracking.updateMany(
      {
        connectionId: connection._id,
        syncVersion: { $ne: currentSyncVersion },
        status: { $ne: 'REMOVED_FROM_SOURCE' }
      },
      {
        $set: { status: 'REMOVED_FROM_SOURCE' }
      }
    );

    // Calculate overall completion
    summary.overallCompletion = summary.studentsProcessed > 0
      ? Math.round(totalPercentageSum / summary.studentsProcessed)
      : 0;

    // 9. Update connection status on SUCCESS
    const now = new Date();
    diagnostics.synchronizationStatus = 'SUCCESS';
    diagnostics.syncTimestamp = now;
    
    // Step 8: After new analysis succeeds, save new metadata
    connection.studentIdColumn = currentStudentIdColumn;
    connection.studentNameColumn = currentStudentNameColumn;
    connection.studentEmailColumn = currentStudentEmailColumn;
    connection.trackableColumns = currentTrackableColumns;
    connection.requiredColumns = currentTrackableColumns; // maintain backward compatibility

    connection.lastSyncedAt = now;
    connection.lastSyncAttempt = now;
    connection.lastSuccessfulSyncAt = now;
    connection.lastSyncStatus = 'SUCCESS';
    connection.lastSyncError = '';
    connection.lastSyncDiagnostics = diagnostics;
    connection.markModified('lastSyncDiagnostics');
    await connection.save();

    console.log('[GoogleSheets] Initial synchronization completed');

    return { ...summary, diagnostics };
  } catch (error) {
    // CRITICAL: On Google API or parsing failure, DO NOT mark students as incomplete.
    // Existing StudentSheetTracking data is left completely intact so that the dashboard
    // can display: "Sync failed — showing last successfully synchronized data."
    const now = new Date();
    connection.lastSyncedAt = now; // Update attempt time
    connection.lastSyncAttempt = now;
    
    const isAttentionRequired = error.message.includes('ATTENTION_REQUIRED');
    if (isAttentionRequired) {
      connection.status = 'ATTENTION_REQUIRED';
    } else {
      connection.lastFailedSyncAt = now;
    }
    
    connection.lastSyncStatus = isAttentionRequired ? 'ATTENTION_REQUIRED' : 'ERROR';
    connection.lastSyncError = error.message || 'Google Sheet synchronization failed.';
    
    // Save diagnostics if they were partially built, or create a minimal one
    if (!diagnostics) {
      diagnostics = connection.lastSyncDiagnostics || {};
    }
    diagnostics.synchronizationStatus = isAttentionRequired ? 'ATTENTION_REQUIRED' : 'ERROR';
    diagnostics.syncTimestamp = now;
    diagnostics.errorMessage = connection.lastSyncError;
    
    connection.lastSyncDiagnostics = diagnostics;
    connection.markModified('lastSyncDiagnostics');

    await connection.save();
    
    throw error;
  }
};

module.exports = {
  syncGoogleSheet
};

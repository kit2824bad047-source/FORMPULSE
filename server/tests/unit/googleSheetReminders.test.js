import { describe, it, expect, vi } from 'vitest';
import * as sheetJob from '../../jobs/googleSheetReminderJob.js';
import { escapeHtml } from '../../utils/htmlHelper.js';

describe('TEST GOOGLE SHEET REMINDERS', () => {
  it('Student name contains HTML characters → HTML must be escaped safely', () => {
    const rawName = '<script>alert("x")</script>';
    const safeName = escapeHtml(rawName);
    
    expect(safeName).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(safeName).not.toContain('<script>');
  });

  it('Missing fields should be formatted securely without exposing raw objects', () => {
    const missingFields = ['Name <script>', 'DOB'];
    const safeMissingList = missingFields.map(f => `- ${escapeHtml(f)}`).join('<br>');

    expect(safeMissingList).toContain('&lt;script&gt;');
    expect(safeMissingList).not.toContain('<script>');
  });
});

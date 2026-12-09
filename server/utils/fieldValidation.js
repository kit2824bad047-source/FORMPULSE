/**
 * Shared Validation Engine for SUBMIVANTA (Server & Client)
 */

const PRESETS = {
  indian_mobile: {
    pattern: /^(?:\+91|91|0)?[6-9]\d{9}$/,
    message: 'Must be a valid 10-digit Indian mobile number',
    normalize: (val) => {
      const digits = val.replace(/\D/g, '');
      return `+91${digits.slice(-10)}`;
    }
  },
  register_number: {
    pattern: /^[a-zA-Z0-9]{6,15}$/,
    message: 'Must be an alphanumeric register number (6-15 chars)',
    normalize: (val) => val.toUpperCase().trim()
  },
  cgpa: {
    pattern: /^(10(?:\.0{1,2})?|[0-9](?:\.[0-9]{1,2})?)$/,
    message: 'Must be a valid CGPA between 0 and 10',
    min: 0, max: 10
  },
  percentage: {
    pattern: /^(100(?:\.0{1,2})?|\d{1,2}(?:\.\d{1,2})?)$/,
    message: 'Must be a valid percentage between 0 and 100',
    min: 0, max: 100
  },
  pin_code: {
    pattern: /^[1-9][0-9]{5}$/,
    message: 'Must be a valid 6-digit PIN code',
  },
  year_of_study: {
    pattern: /^[1-4]$/,
    message: 'Must be a year between 1 and 4',
    min: 1, max: 4
  },
  name: {
    pattern: /^[a-zA-Z\s.'-]+$/,
    message: 'Name can only contain letters, spaces, dots, hyphens, and apostrophes',
    normalize: (val) => val.replace(/\s+/g, ' ').trim()
  },
  url: {
    pattern: /^https?:\/\/.+$/,
    message: 'Must be a valid URL starting with http:// or https://',
    normalize: (val) => val.trim()
  },
  aadhaar_like: {
    pattern: /^\d{12}$/,
    message: 'Must be exactly 12 digits',
    normalize: (val) => val.replace(/\D/g, '')
  },
  email_domain: {
    // pattern checked dynamically via allowedEmailDomains
    normalize: (val) => val.toLowerCase().trim()
  }
};

const isEmpty = (val) => {
  if (val === undefined || val === null || val === '') return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
};

// Returns { valid: boolean, error: string|null, normalizedValue: any }
const validateAnswer = (field, value, { isSubmit, context = {} } = {}) => {
  let val = value;
  let valid = true;
  let error = null;

  if (isEmpty(val)) {
    if (isSubmit && field.required) {
      return { valid: false, error: 'This field is required.', normalizedValue: val };
    }
    return { valid: true, error: null, normalizedValue: val };
  }

  // Type string lengths / oversized check
  if (typeof val === 'string' && val.length > 5000) {
    return { valid: false, error: 'Input is too long (max 5000 chars)', normalizedValue: null };
  }

  const vConfig = field.validation || {};
  const preset = vConfig.preset ? PRESETS[vConfig.preset] : null;

  // 1. Normalization
  if (typeof val === 'string') {
    val = val.trim();
    if (preset && preset.normalize) val = preset.normalize(val);
    if (field.type === 'email') val = val.toLowerCase();
  }

  // Helper for setting error
  const fail = (msg) => { valid = false; error = msg; };

  // 2. Type & Basic Constraints Validation
  switch (field.type) {
    case 'number': {
      const num = Number(val);
      if (isNaN(num)) fail('Must be a valid number.');
      else {
        val = num; // normalize to number type
        const min = preset?.min ?? vConfig.min;
        const max = preset?.max ?? vConfig.max;
        if (min !== undefined && num < min) fail(`Minimum allowed value is ${min}.`);
        else if (max !== undefined && num > max) fail(`Maximum allowed value is ${max}.`);
      }
      break;
    }
    case 'email': {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(val)) fail('Must be a valid email address.');
      else if (vConfig.allowedEmailDomains && vConfig.allowedEmailDomains.length > 0) {
        const domain = val.split('@')[1];
        if (!vConfig.allowedEmailDomains.includes(domain)) {
          fail(`Email domain must be one of: ${vConfig.allowedEmailDomains.join(', ')}`);
        }
      }
      break;
    }
    case 'date': {
      const d = new Date(val);
      if (isNaN(d.getTime())) fail('Must be a valid date.');
      else {
        // Strip time for purely date comparisons if needed, but simple compare is fine for ISO strings
        const now = new Date();
        now.setHours(0,0,0,0);
        const inputDate = new Date(val);
        inputDate.setHours(0,0,0,0);

        if (vConfig.allowPast === false && inputDate < now) fail('Past dates are not allowed.');
        if (vConfig.allowFuture === false && inputDate > now) fail('Future dates are not allowed.');
        
        if (vConfig.minDate && inputDate < new Date(vConfig.minDate)) fail(`Date cannot be earlier than ${vConfig.minDate}.`);
        if (vConfig.maxDate && inputDate > new Date(vConfig.maxDate)) fail(`Date cannot be later than ${vConfig.maxDate}.`);
      }
      break;
    }
    case 'dropdown':
    case 'radio': {
      if (field.options && field.options.length > 0 && !field.options.includes(val)) {
        fail('Please select a valid option.');
      }
      break;
    }
    case 'checkbox': {
      if (!Array.isArray(val)) {
        fail('Invalid format for checkbox selections.');
      } else {
        const invalidSelections = val.filter(item => !field.options.includes(item));
        if (invalidSelections.length > 0) fail('One or more selected options are invalid.');
        if (vConfig.minSelections !== undefined && val.length < vConfig.minSelections) fail(`Please select at least ${vConfig.minSelections} option(s).`);
        if (vConfig.maxSelections !== undefined && val.length > vConfig.maxSelections) fail(`Please select no more than ${vConfig.maxSelections} option(s).`);
      }
      break;
    }
    case 'short_text':
    case 'long_text':
    case 'phone':
    case 'url': {
      if (typeof val !== 'string') fail('Must be a string.');
      else {
        if (vConfig.minLength !== undefined && val.length < vConfig.minLength) fail(`Minimum length is ${vConfig.minLength} characters.`);
        if (vConfig.maxLength !== undefined && val.length > vConfig.maxLength) fail(`Maximum length is ${vConfig.maxLength} characters.`);
      }
      break;
    }
  }

  // 3. Preset and Pattern Validation
  if (valid && typeof val === 'string' && !isEmpty(val)) {
    if (preset && preset.pattern) {
      if (!preset.pattern.test(val)) fail(preset.message);
    } else if (vConfig.pattern) {
      try {
        // Cap pattern matching length to avoid catastrophic backtracking
        if (val.length > 1000) fail('Input too long for pattern validation.');
        else {
          const regex = new RegExp(vConfig.pattern);
          if (!regex.test(val)) fail(vConfig.patternMessage || 'Invalid format.');
        }
      } catch (e) {
        fail('Internal error: Invalid regex pattern configured for this field.');
      }
    }
  }

  // Draft overrides: if drafting and we have format errors, return valid=true but keep the error as a warning (client can handle this).
  // On server, we won't reject a draft for format errors.
  // We'll indicate "isWarning" if we are not submitting.
  if (!valid && !isSubmit) {
    return { valid: true, error: error, isWarning: true, normalizedValue: val };
  }

  return { valid, error: valid ? null : error, normalizedValue: val };
};

const validateSubmission = (form, answers, { isSubmit, context } = {}) => {
  const errors = [];
  const normalizedAnswers = [];

  const answerMap = {};
  answers.forEach((a) => { answerMap[a.fieldId] = a.value; });

  for (const field of form.fields) {
    const fieldId = field._id.toString();
    const rawValue = answerMap[fieldId];
    
    // Ignore locked prefilled fields tampering logic here if context allows us to inject profile data over it
    // Wait, the controller will handle locked prefilled replacement before calling this, or right after.
    // Actually, it's safer if the controller does that before validating.

    const { valid, error, normalizedValue } = validateAnswer(field, rawValue, { isSubmit, context });

    if (!valid) {
      errors.push({ fieldId, label: field.label, message: error });
    } else if (normalizedValue !== undefined && normalizedValue !== null && normalizedValue !== '') {
      // Don't push empty strings/nulls to save DB space and keep arrays clean, unless required (which is caught above)
      if (!(Array.isArray(normalizedValue) && normalizedValue.length === 0)) {
        normalizedAnswers.push({ fieldId, value: normalizedValue });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedAnswers
  };
};

module.exports = {
  PRESETS,
  validateAnswer,
  validateSubmission
};

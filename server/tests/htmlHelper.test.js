import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../utils/htmlHelper.js';

describe('HTML Helper', () => {
  it('should escape HTML characters', () => {
    const input = '<script>alert("hello")</script>';
    const output = escapeHtml(input);
    expect(output).toBe('&lt;script&gt;alert(&quot;hello&quot;)&lt;/script&gt;');
  });

  it('should convert newlines to <br>', () => {
    const input = 'line 1\nline 2';
    const output = escapeHtml(input);
    expect(output).toBe('line 1<br>line 2');
  });
});

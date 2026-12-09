function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#039;')
    .replace(/\n/g, '<br>');
}

function escapeAttr(str) {
  if (typeof str !== 'string') return '#';
  if (!/^https?:\/\//i.test(str)) return '#';
  return escapeHtml(str);
}

module.exports = {
  escapeHtml,
  escapeAttr
};

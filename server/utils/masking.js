exports.maskPhone = (phone) => {
  if (!phone) return phone;
  if (phone.length <= 4) return '****';
  return phone.slice(0, phone.length - 4).replace(/[0-9]/g, '*') + phone.slice(-4);
};

exports.maskEmail = (email) => {
  if (!email) return email;
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const name = parts[0];
  const domain = parts[1];
  if (name.length <= 2) return `${name[0]}*@${domain}`;
  return `${name[0]}***${name[name.length-1]}@${domain}`;
};

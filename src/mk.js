// helper: build a level from ASCII rows, validate row widths
function lv(name, hint, rows, extra) {
  const w = rows[0].length; rows.forEach((r, j) => { if (r.length !== w) throw new Error(name + ' row ' + j + ' len ' + r.length + ' != ' + w + ': ' + r); });
  return Object.assign({ name, hint, map: rows }, extra || {});
}
module.exports = { lv };

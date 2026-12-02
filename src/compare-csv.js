export function comparisonCsv(rows) {
  const safe = (value) => {
    let s = String(value ?? "");
    if (/^[\t\r\n ]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return (
    "\uFEFF" +
    [["Type", "Change", "Name / connection"], ...rows]
      .map((row) => row.map(safe).join(","))
      .join("\r\n") +
    "\r\n"
  );
}

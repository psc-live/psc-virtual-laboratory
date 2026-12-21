import { adaptFranckHertzRows, adaptNewtonsRingsRows, adaptOpticalFibreRows } from "./featured-experiment-adapters.js";

const source = window.PSCVLResearchSource;
if (source) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn secondary";
  button.textContent = "Export research record (.json)";
  button.addEventListener("click", () => {
    try {
      const rows = source.getRows();
      if (!rows.length) throw new Error("Record at least one reading first.");
      const options = { dataOrigin: "simulation", parameters: source.getParameters?.() ?? {} };
      const records = source.experimentId === "franck-hertz"
        ? adaptFranckHertzRows(rows, options)
        : source.experimentId === "newtons-rings"
          ? adaptNewtonsRingsRows(rows, options)
          : adaptOpticalFibreRows(rows, options);
      const payload = { platform: "PSC-VL", schemaVersion: "1.1.0", records };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `PSC-VL-${source.experimentId}-research-records.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      window.alert(`Research record export unavailable: ${error.message}`);
    }
  });
  const csv = document.getElementById("csv");
  csv?.insertAdjacentElement("afterend", button);
}

export function DataPanel({ fileInputRef, onExport, onImportClick, onImportFile, onLoadSampleData }) {
  return (
    <section className="panel data-panel" id="data" aria-label="Import and export data">
      <div className="panel-heading">
        <div>
          <h2>Local data</h2>
          <p>Load examples, export a backup JSON file, or replace this browser data from a saved file.</p>
        </div>
      </div>

      <input
        accept="application/json,.json"
        className="visually-hidden"
        onChange={onImportFile}
        ref={fileInputRef}
        type="file"
      />

      <div className="action-row">
        <button className="secondary-button" onClick={onLoadSampleData} type="button">
          Load sample jobs
        </button>
        <button className="secondary-button" onClick={onImportClick} type="button">
          Import Jobs From File
        </button>
        <button onClick={onExport} type="button">
          Export Jobs to File
        </button>
      </div>
    </section>
  );
}

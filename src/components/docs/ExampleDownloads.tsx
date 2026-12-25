/** The made-up control-unit example; linked as normal public assets, just like upload templates. */
const DATA_FILES = [
  "suppliers.csv", "materials.csv", "products.csv", "customers.csv",
  "bom_single_level.csv", "inbound_logistics.csv", "outbound_logistics.csv",
];
const RECORD_FILES = ["protocol.json", "verification.json"];

const link =
  "inline-flex min-h-11 items-center rounded-sm border border-border px-3 text-sm text-primary hover:bg-muted";

function FileLinks({ files }: { files: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {files.map((file) => (
        <a key={file} href={`/examples/control-unit/${file}`} download className={link}>
          {file}
        </a>
      ))}
    </div>
  );
}

export function ExampleDownloads() {
  return (
    <div className="rounded-sm border border-border bg-card p-4 space-y-3">
      <p className="font-semibold text-sm">Files to upload: made-up data for a control unit</p>
      <FileLinks files={DATA_FILES} />
      <p className="text-sm text-muted-foreground">
        Not for uploading: the settings of the same experiment and the results we got from it.
      </p>
      <FileLinks files={RECORD_FILES} />
    </div>
  );
}

import { outcomes } from "./report.mjs";

export function Icon({ name, size = 18, ...props }) {
  const paths = {
    external: "M6 18 18 6M6 6h12v12",
    right: "M4 12h16m-7-7 7 7-7 7",
    back: "M20 12H4m7 7-7-7 7-7",
    close: "M6 6l12 12M6 18 18 6",
    pointer: "M4 3 10 20 12.5 13.5 19 11Z M13 14l6 6",
    tap: "M8 10V5a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v3-1a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2l-4-5a2 2 0 0 1 3-3l2 2V9",
    upload: "M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
    tick: "m4 12 5 5L20 6",
    sun: "M12 4V2m0 20v-2M4.93 4.93 3.5 3.5m17 17-1.43-1.43M4 12H2m20 0h-2M4.93 19.07 3.5 20.5m17-17-1.43 1.43M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
    moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
    sunset: "M12 3v4m-6.4 3.6 2.8 2.8M18.4 10.6l-2.8 2.8M3 17h18M7 17a5 5 0 0 1 10 0",
    cloud: "M6.5 19h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0-.5 9.5Z",
    rain: "M6.5 15h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 5.5a4.5 4.5 0 0 0-.5 9.5ZM9 19l-1 3m4-3-1 3m4-3-1 3",
    lab: "M9 3h6m-5 0v5l-5 8.5A2 2 0 0 0 6.7 19.5h10.6a2 2 0 0 0 1.7-3L14 8V3",
    refresh: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
    copy: "M9 9h10v10H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d={paths[name]} />
    </svg>
  );
}

export function Status({ test }) {
  const { label, tone } = outcomes[test.status] || outcomes.QUARANTINED;
  return (
    <span className="status inline-flex shrink-0 items-center gap-1.5" data-tone={tone}>
      <span className="size-1.5 rounded-full bg-current" />{label}
    </span>
  );
}

export function Portrait({ person }) {
  const [x, y] = person.portrait;
  // Frame a 68px square of the same artwork at any display size.
  return <span className="portrait" aria-hidden="true" style={{
    backgroundSize: (1536 / 68 * 100) + "% auto",
    backgroundPosition: ((x - 34) / (1536 - 68) * 100) + "% " + ((y - 34) / (1024 - 68) * 100) + "%",
  }} />;
}

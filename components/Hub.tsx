const routes = [
  { d: "M300 225 C300 164 290 105 300 47", dur: "3.8s", begin: "0s", icon: <><path d="M4 7 12 3l8 4v10l-8 4-8-4V7Z" /><path d="m4 7 8 4 8-4M12 11v10" /></> },
  { d: "M300 225 C225 225 155 225 76 225", dur: "4.8s", begin: "-.9s", icon: <><path d="M2.5 7h10.5v9.5H2.5zM13 10.5h4.2l3.8 3.4v2.6h-8v-6Z" /><circle cx="7" cy="17.5" r="1.7" /><circle cx="17" cy="17.5" r="1.7" /></> },
  { d: "M300 225 C375 225 452 225 524 225", dur: "4.2s", begin: "-1.7s", icon: <path d="M3 15h18l-2.5 4h-13L3 15ZM7 15V8h10v7M10 8V5h4v3M3 21c1 .6 2 .6 3 0s2-.6 3 0 2 .6 3 0 2-.6 3 0 2 .6 3 0 2-.6 3 0" /> },
  { d: "M300 225 C300 297 300 350 300 402", dur: "4.5s", begin: "-2.3s", icon: <><rect x="3" y="5" width="18" height="14" /><path d="m4 7 8 6 8-6" /></> },
];

/** The LexBridge circle: four specialist services, each with work moving to and from one centre. */
export default function Hub() {
  return (
    <div className="hub" role="img" aria-label="One relationship connecting your business with national and international courier, sea and air freight, mailroom and trucking">
      <svg className="hub-flow" viewBox="0 0 600 450" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g className="hub-routes">{routes.map((r) => <path key={r.d} d={r.d} />)}</g>
        <g className="hub-packets">
          {routes.map((r) => (
            <g key={r.d}>
              <circle className="hub-badge" r="18" />
              <g className="hub-symbol" transform="translate(-10 -10) scale(.83)">{r.icon}</g>
              <animateMotion dur={r.dur} begin={r.begin} repeatCount="indefinite" path={r.d} />
            </g>
          ))}
        </g>
      </svg>
      <div className="hub-orbit hub-orbit-one" aria-hidden="true" />
      <div className="hub-orbit hub-orbit-two" aria-hidden="true" />
      <span className="hub-node hub-node-top" aria-hidden="true">National &amp; International Courier</span>
      <span className="hub-node hub-node-left" aria-hidden="true">Trucking</span>
      <span className="hub-node hub-node-right" aria-hidden="true">Sea and Air Freight</span>
      <span className="hub-node hub-node-bottom" aria-hidden="true">Mailroom</span>
      <div className="hub-center" aria-hidden="true"><span>One connection.</span><strong>LexBridge</strong><span>More possibilities.</span></div>
    </div>
  );
}

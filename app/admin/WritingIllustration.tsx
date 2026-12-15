/** The ink and paper colours follow the current desk theme. */
export default function WritingIllustration() {
  const ink = 'var(--foreground)';
  const paper = 'var(--card)';
  const gold = 'var(--marker)';
  return (
    <svg
      viewBox="0 0 360 186"
      aria-hidden="true"
      fill="none"
      stroke={ink}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="197" cy="84" r="71" stroke="none" fill={gold} opacity=".23" />
      <g opacity=".45" strokeWidth=".8">
        <path d="M15 143h310M56 149h255M289 153h52M28 153h61M143 165h74M69 158h84M240 156h34" />
        <path d="M57 135l-9 8m15-8-9 8m16-8-9 8m15-8-9 8m15-8-9 8m15-8-9 8m15-8-9 8m15-8-9 8m210-7-8 7m14-7-8 7m14-7-8 7" />
      </g>
      {/* A sprig behind the right-hand page */}
      <g strokeWidth="1.4">
        <path d="M276 141q14-44 40-80m-34 62 28-22m-18 0 1-32m-11 56 43-4" />
        <g fill={ink}>
          <path d="M305 78q4-24 24-32-2 18-24 32Zm-12 13q-13-20-2-36 7 16 2 36Zm11 15q9-20 32-23-10 19-32 23Zm8 16q19-10 33 2-20 6-33-2Zm-32 1q-14-16-7-31 11 12 7 31Z" />
        </g>
        <path
          stroke={paper}
          strokeWidth=".8"
          d="m307 75 14-19m-28 31-3-22m17 39 20-15m-13 33 22 1m-56-4-6-19"
        />
      </g>
      {/* Ink bottle */}
      <g strokeWidth="1.6">
        <path d="M37 97h28v13q12 4 12 11v17q0 5-25 5t-27-5v-17q0-7 12-11Z" fill={paper} />
        <path d="M25 119q18 6 52 0v19q-16 9-52 0Z" fill={ink} />
        <path d="M36 97q15 3 30 0v8q-15 4-30 0Z" fill={gold} />
        <ellipse cx="51" cy="97" rx="15" ry="2.6" fill={ink} />
        <path d="M41 108v3l-9 5m33-6q-13 4-23 2" strokeWidth="1" />
        <path stroke={paper} d="M31 125v9m4-7v6m4 6 13 1" />
      </g>
      {/* Cover, page edges and binding */}
      <path d="M91 76 263 67l36 78-13 5-101 10q-13 13-27 4L49 152l-2-5Z" fill={ink} strokeWidth="2" />
      <path d="m91 70 168-6 33 74v7l-108 12q-11 10-25 3L54 148v-8Z" fill={paper} strokeWidth="1.5" />
      <path d="M56 144q88 5 109 15m16-5 110-13m-108 15 85-10" />
      <path
        d="M55 140q78-4 115 17l9-80Q146 57 94 63Zm115 17q32-25 122-19l-34-80q-51-2-79 19Z"
        fill={paper}
        strokeWidth="1.8"
      />
      <path
        d="M90 71q48-7 83 10l-8 62q-34-17-100-12m120-52q28-19 71-16m-81 86q25-19 108-15m-101-4 5-40"
        strokeWidth=".95"
      />
      <g strokeWidth="1.1" opacity=".6">
        <path d="M100 81q31-2 59 8M96 89q38-1 65 9m-69-1q36-1 61 8m-64 0q38-2 71 10m-76-2q33-1 57 6m-61 2q41-1 67 8M198 84q16-9 50-9m-52 17q19-9 48-9m-49 18q17-8 46-9m-47 19 21-7" />
      </g>
      <path d="M110 141q9 1 14 3l-17 28-3-10-13 4Z" fill={gold} strokeWidth="1.2" />
      <path d="m94 165 16-22m12 3-15 24" strokeWidth=".8" opacity=".5" />
      {/* Fountain pen and gold nib */}
      <g transform="translate(199 132) rotate(-42)" strokeWidth="1.5">
        <path d="M0 0q10-2 17-7l10 3v8L17 7Q11 3 0 0Z" fill={gold} />
        <circle cx="14" cy="0" r="1.3" fill={ink} />
        <path d="M1 0h12" />
        <path d="M24-5h18l2-2h79q10 0 10 7t-10 7H44l-2-2H24Z" fill={ink} />
        <path d="M43-7h6V7h-6zm31-1h5V8h-5zm46 1h4V7h-4z" fill={gold} />
        <path d="M84-4h31m-61 1h15M28-2h11" stroke={paper} strokeWidth="1.1" />
        <path d="M118-4q-3-7-32-5" strokeWidth="2.6" />
      </g>
      <path d="M114 28v16m-7-8h14M266 21v10m-5-5h10M56 63v12m-6-6h12" stroke="var(--sun)" strokeWidth="1.6" />
      <circle cx="82" cy="49" r="2.5" stroke="var(--sun)" />
      <circle cx="288" cy="40" r="2" fill={gold} stroke="none" />
    </svg>
  );
}

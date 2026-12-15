import { lastPage, stories } from '@/lib/story';
import s from './together.module.css';

export type SceneName = 'station' | 'street' | 'reunited';

function Train() {
  return (
    <>
      <g stroke="#191a19" strokeWidth="3" fill="none">
        <path d="M42 280V116H126M41 140L79 116M329 264V160H409M329 185L370 160M-10 114Q221 178 466 127M0 166Q159 212 450 152" />
      </g>
      <g className={s.train}>
        <g transform="translate(-10 -25) rotate(-5 220 300)">
          <path d="M-60 262H372Q418 262 485 328V358H-60Z" fill="#f7f5e9" />
          <rect x="-60" y="275" width="479" height="41" fill="#202226" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect
              key={i}
              x={i * 68 - 41}
              y="279"
              width="47"
              height="33"
              rx="5"
              fill={i % 3 === 1 ? '#ffe59a' : '#eeeade'}
            />
          ))}
          <path d="M-60 335H480" stroke="#ffbb00" strokeWidth="7" />
        </g>
      </g>
      <path d="M0 365 440 330M0 400 440 365" stroke="#85837a" strokeWidth="2" />
      <path d="M0 385 440 350" stroke="#53544f" strokeWidth="7" strokeDasharray="5 12" />
    </>
  );
}

function Shop({ scene }: { scene: SceneName }) {
  return (
    <g fill="#141517">
      <path d="M45 208H406L429 251H20Z" />
      <rect x="42" y="250" width="363" height="117" />
      <rect x="61" y="257" width="323" height="86" fill="#ffdc71" />
      <path d="M61 257H384V273H61Z" fill="#e9b446" />
      <path d="M76 305h293v7H76zM90 257h5v87h-5zM196 257h5v87h-5zM324 257h5v87h-5z" />
      <rect x="178" y="201" width="92" height="37" rx="2" fill="#fff6e2" />
      <text x="224" y="227" textAnchor="middle" fontSize="20" fontWeight="600">
        書 店
      </text>
      <circle cx="240" cy="283" r="10" />
      <path d="M222 343v-34q0-16 18-16t18 16v34z" />
      {scene === 'reunited' && (
        <g>
          <circle cx="288" cy="283" r="10" />
          <path d="M270 343v-34q0-16 18-16t18 16v34z" />
        </g>
      )}
      <path d="M104 366H355L423 415H23Z" fill="#ffdc71" opacity=".28" />
      <g fill="#312c20">
        <path d="M104 300h67v5h-67zM109 277h7v23h-7zM119 281h6v19h-6zM128 278h8v22h-8zM140 279l7-2 8 21-7 2zM345 284h5v21h-5zM353 278h7v27h-7z" />
        <path
          d="M111 317h9v26h-9zM123 322h6v21h-6zM131 319h7v24h-7zM142 321h9v22h-9zM155 318h5v25h-5zM164 322h7v21h-7zM348 320h8v23h-8zM359 325h6v18h-6z"
          opacity=".65"
        />
      </g>
    </g>
  );
}

export type Page = 0 | 1 | 'last';
export default function Scene({ scene, page }: { scene: SceneName; page?: Page }) {
  const night = scene === 'street';
  const passage = page === 'last' ? lastPage : page !== undefined ? stories[page] : null;
  return (
    <figure className={s.scene} data-night={night} data-page={page}>
      {passage ? (
        <figcaption className={s.passage}>
          <span>
            {page === 'last' ? '终篇' : page === 0 ? '上篇 · 北站' : '下篇 · 书店'}
            {page !== 'last' && <time>19:07</time>}
          </span>
          <strong>{passage.title}</strong>
          {passage.paragraphs.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <p>{passage.message}</p>
        </figcaption>
      ) : (
        <figcaption>
          <span>{scene === 'station' ? '北站' : '书店'}</span>
          <time>19:07</time>
        </figcaption>
      )}
      <svg className={s.city} aria-hidden="true" viewBox="0 0 440 415" preserveAspectRatio="xMidYMax meet">
        <circle cx="308" cy="122" r="82" fill={night ? '#ffd567' : '#fff5d4'} />
        <path
          d="M0 180H43V114H91V169H115V86H158V171H182V128H215V186H255V145H274V183H322V114H362V162H406V96H440V415H0Z"
          fill={night ? '#3b3e44' : '#f2bf3a'}
        />
        <path
          d="M0 194H84V175H132V208H165V176H218V206H243V134H298V197H328V169H378V202H440V415H0Z"
          fill="#50504c"
        />
        <path d="M0 240Q215 190 440 244V415H0Z" fill="#17181a" />
        {scene === 'station' ? <Train /> : <Shop scene={scene} />}
      </svg>
    </figure>
  );
}

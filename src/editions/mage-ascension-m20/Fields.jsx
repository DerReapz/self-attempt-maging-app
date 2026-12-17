import { useRef } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { attributes, primaryAbilities, spheres } from './creation.js';
import { affinities } from './guided.js';
import { backgroundNames, wounds, damage } from './schema.js';
import './m20.css';

export const title = key => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

export function Frame({ name, actions, children }) {
  const g = useTheme();
  const panel = useRef(null);
  return <section className="m20" ref={panel} onClick={event => {
    const button = event.target.closest('button');
    if (button?.closest('nav,footer')) {
      panel.current.scrollTop = 0;
      requestAnimationFrame(() => panel.current?.querySelector('nav [aria-current=true]')?.scrollIntoView({
        block: 'nearest', inline: 'nearest',
      }));
    }
  }} style={{ background: g.bg, color: g.text,
    '--gold': g.gold, '--dim': g.textDim, '--panel': g.card, '--border': g.border, '--bg': g.bg }}>
    <div className="m20-inner">
      <header><div><small>MAGE · 20TH ANNIVERSARY</small><h1>{name}</h1></div>{actions}</header>
      {children}
    </div>
  </section>;
}

export function changeAt(data, path, value) {
  const [key, ...rest] = path;
  const copy = Array.isArray(data) ? [...data] : { ...data };
  copy[key] = rest.length ? changeAt(data[key], rest, value) : value;
  return copy;
}

export function Field({ data, set, path, label = title(path.at(-1)), choices, long, max }) {
  const value = path.reduce((row, key) => row[key], data);
  const number = typeof value === 'number';
  const update = next => set(old => changeAt(old, path, next));
  const props = { value, 'aria-label': label, onChange: e => update(e.target.value) };
  return <label className={long ? 'long' : ''}>
    <span>{label}</span>
    {choices ? <select {...props}><option value="">—</option>
      {value && !choices.includes(value) && <option>{value}</option>}
      {choices.filter(Boolean).map(option => <option key={option}>{option}</option>)}
    </select> : number ? <span className="rating">
      <button type="button" aria-label={'Decrease ' + label} disabled={value <= 0} onClick={() => update(value - 1)}>−</button>
      <input type="number" inputMode="numeric" min="0" max={max} aria-label={label} value={value}
        onFocus={e => e.target.select()} onChange={e => {
          const n = Number(e.target.value);
          if (Number.isSafeInteger(n) && n >= 0) update(n);
        }} />
      <button type="button" aria-label={'Increase ' + label} disabled={value >= (max ?? Number.MAX_SAFE_INTEGER)} onClick={() => update(value + 1)}>+</button>
    </span> : long ? <textarea {...props} rows="3" /> : <input {...props} />}
  </label>;
}

export function Fields({ data, set, section, guided = false, extra = false, base }) {
  const field = (path, props = {}) => <Field key={path.join('.')} data={data} set={set} path={path} {...props} />;
  const grid = children => <div className="m20-grid">{children}</div>;
  if (section === 'identity') return grid(['name','player','chronicle','concept','nature','demeanor','essence','affiliation','sect'].map(key =>
    field(['identity',key], { choices: guided && key === 'affiliation' ? Object.keys(affinities) : undefined })));
  if (section === 'attributes' || section === 'abilities') {
    const groups = section === 'attributes' ? attributes : primaryAbilities;
    return Object.entries(groups).map(([group, names]) => {
      const row = data[section][group];
      const used = names.reduce((sum, name) => sum + row[name], 0) - (section === 'attributes' ? 3 : 0);
      const cap = guided && !extra && section === 'abilities' ? 3 : 5;
      return <div key={group}><h3>{title(group)} {guided && !extra && ' · ' + used + ' allocated'}</h3>
        {grid(names.map(name => field([section,group,name], {
          max: extra ? Math.max(0, cap - base[section][group][name]) : cap,
        })))}
      </div>;
    });
  }
  if (section === 'focus') return <>
    {grid([field(['focus','paradigm']), field(['focus','practice']),
      ...data.focus.instruments.map((_, i) => field(['focus','instruments',i], { label: 'Instrument ' + (i + 1) }))])}
    <button onClick={() => set(old => changeAt(old, ['focus','instruments'], [...old.focus.instruments, '']))}>Add instrument</button>
  </>;
  if (section === 'spheres') {
    const allowed = guided ? (Object.hasOwn(affinities, data.identity?.affiliation) ? affinities[data.identity.affiliation] : []) : spheres;
    return <>
      {!extra && grid([field(['arete'], { label: 'Arete', max: guided ? 3 : 10 }),
        field(['affinity'], { label: 'Affinity Sphere', choices: allowed })])}
      {guided && !extra && <p>{Object.values(data.spheres).reduce((a,b) => a + b, 0)} of 6 dots allocated</p>}
      {grid(spheres.map(name => field(['spheres', name], { max: 5 })))}
    </>;
  }
  if (section === 'backgrounds') return grid(backgroundNames.map(name => field(['backgrounds',name])));
  if (section === 'resources') return grid([
    field(['willpower','permanent'], { label: 'Permanent Willpower', max: 10 }),
    field(['willpower','current'], { label: 'Current Willpower', max: 10 }),
    field(['quintessence']), field(['paradox']), field(['permanentParadox']),
    field(['experience','earned'], { label: 'Experience earned' }), field(['experience','spent'], { label: 'Experience spent' }),
    ...data.health.map((_, i) => field(['health', i], { label: wounds[i] ?? 'Health ' + (i + 1), choices: damage })),
  ]);
  if (section === 'notes') return grid(['specialties','secondaryAbilities','otherTraits','merits','flaws',
    'avatarDescription','appearance','history','equipment','notes'].map(key => field([key], { long: true })));
}

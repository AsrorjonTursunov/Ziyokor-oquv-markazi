export default function ListSection({ id, title, items, empty }) {
  if (!items.length && !empty) return null
  return <section id={id}><h2>{title}</h2>
    {items.length ? <ul className="list">{items.map((i) => <li key={i.name + i.text}><h3>{i.name}</h3><p>{i.text}</p></li>)}</ul> : <p>{empty}</p>}
  </section>
}

export default function ListSection({ id, title, items, empty, className }) {
  if (!items.length && !empty) return null
  return <section id={id} className={className}><h2>{title}</h2>
    {items.length ? <ul className="list">{items.map((i) => <li key={i.name + i.text}>
      <div className="list-head">
        {i.image && <img className="list-photo" src={i.image} alt={i.name} loading="lazy" width="72" height="72" />}
        <div><h3>{i.name}</h3>{i.meta && <p className="list-meta">{i.meta}</p>}</div>
      </div>
      <p>{i.text}</p>
    </li>)}</ul> : <p>{empty}</p>}
  </section>
}

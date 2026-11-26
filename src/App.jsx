import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowDownUp,
  CalendarDays,
  ChevronRight,
  Disc3,
  Pencil,
  Plus,
  MapPin,
  RefreshCw,
  Search,
  Signal,
  SignalZero,
  Trash2,
  X,
} from 'lucide-react'

const resources = [
  { id: 'artists', label: 'Artistes', singular: 'artiste', endpoint: '/api/artists', icon: Disc3 },
  { id: 'concerts', label: 'Concerts', singular: 'concert', endpoint: '/api/concerts', icon: CalendarDays },
  { id: 'venues', label: 'Lieux', singular: 'lieu', endpoint: '/api/venues', icon: MapPin },
]

async function getResource(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`L’API a répondu avec le statut ${response.status}.`)
  }
  return response.json()
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(date)
}

function initialFormValues(resourceId, item, artists) {
  if (resourceId === 'artists') {
    return { name: item?.name || '', genre: item?.genre || '' }
  }
  if (resourceId === 'concerts') {
    return {
      date: item?.date || '',
      artist_id: String(item?.artist_id || artists[0]?.id || ''),
    }
  }
  return { city: item?.city || '', country: item?.country || '' }
}

function RecordDialog({ resource, mode, item, artists, onClose, onSave, onDelete }) {
  const [values, setValues] = useState(() => initialFormValues(resource.id, item, artists))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isDelete = mode === 'delete'
  const title = isDelete
    ? `Supprimer ce ${resource.singular}`
    : `${mode === 'create' ? 'Ajouter un' : 'Modifier ce'} ${resource.singular}`

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(values, item)
    } catch (saveError) {
      setError(saveError.message || 'La modification a échoué.')
      setSaving(false)
    }
  }

  async function confirmDelete() {
    setSaving(true)
    setError('')
    try {
      await onDelete(item)
    } catch (deleteError) {
      setError(deleteError.message || 'La suppression a échoué.')
      setSaving(false)
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="record-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{resource.label}</p>
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Fermer" title="Fermer">
            <X size={18} />
          </button>
        </div>

        {isDelete ? (
          <div className="delete-confirmation">
            <p>Confirmer la suppression de cet élément ?</p>
            <strong>{item?.name || item?.city || formatDate(item?.date || '')}</strong>
            <span>Cette action est irréversible.</span>
          </div>
        ) : (
          <form id="record-form" className="record-form" onSubmit={submit}>
            {resource.id === 'artists' && <>
              <label>Nom
                <input autoFocus name="name" value={values.name} onChange={updateField} required maxLength={120} placeholder="Nom de l’artiste" />
              </label>
              <label>Genre musical
                <input name="genre" value={values.genre} onChange={updateField} required maxLength={80} placeholder="Ex. rap, pop, rock" />
              </label>
            </>}
            {resource.id === 'concerts' && <>
              <label>Date du concert
                <input autoFocus type="date" name="date" value={values.date} onChange={updateField} required />
              </label>
              <label>Artiste
                <select name="artist_id" value={values.artist_id} onChange={updateField} required>
                  <option value="" disabled>Choisir un artiste</option>
                  {artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
                </select>
              </label>
            </>}
            {resource.id === 'venues' && <>
              <label>Ville
                <input autoFocus name="city" value={values.city} onChange={updateField} required maxLength={120} placeholder="Ex. Paris" />
              </label>
              <label>Pays
                <input name="country" value={values.country} onChange={updateField} required maxLength={120} placeholder="Ex. France" />
              </label>
            </>}
          </form>
        )}

        {error && <p className="dialog-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="cancel-button" type="button" onClick={onClose} disabled={saving}>Annuler</button>
          {isDelete ? (
            <button className="delete-button" type="button" onClick={confirmDelete} disabled={saving}>
              <Trash2 size={15} />{saving ? 'Suppression…' : 'Supprimer'}
            </button>
          ) : (
            <button className="save-button" type="submit" form="record-form" disabled={saving}>
              {saving ? 'Enregistrement…' : mode === 'create' ? 'Créer' : 'Enregistrer'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

function App() {
  const [activeResource, setActiveResource] = useState('artists')
  const [rows, setRows] = useState([])
  const [artists, setArtists] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [requestNumber, setRequestNumber] = useState(0)
  const [dialog, setDialog] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const resource = resources.find((item) => item.id === activeResource)

    async function load() {
      setLoading(true)
      setError('')
      try {
        const [items, artistItems] = await Promise.all([
          getResource(resource.endpoint, controller.signal),
          activeResource === 'concerts' && artists.length === 0
            ? getResource('/api/artists', controller.signal)
            : Promise.resolve(artists),
        ])
        setRows(Array.isArray(items) ? items : [])
        if (activeResource === 'concerts' && artists.length === 0) {
          setArtists(artistItems)
        }
        setLastUpdated(new Date())
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setError(loadError.message || 'Impossible de joindre l’API.')
          setRows([])
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    load()
    return () => controller.abort()
  }, [activeResource, requestNumber])

  const filteredRows = rows.filter((row) => {
    const artist = artists.find((item) => item.id === row.artist_id)
    const searchable = [
      row.name,
      row.genre,
      row.city,
      row.country,
      row.date,
      artist?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('fr')
    return searchable.includes(query.trim().toLocaleLowerCase('fr'))
  })

  const selectedResource = resources.find((item) => item.id === activeResource)
  const ResourceIcon = selectedResource.icon
  const apiOnline = !loading && !error

  async function saveRecord(values, item) {
    const url = item ? `${selectedResource.endpoint}/${item.id}` : selectedResource.endpoint
    const payload = activeResource === 'concerts'
      ? { ...values, artist_id: Number(values.artist_id) }
      : values
    const response = await fetch(url, {
      method: item ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.message || `Erreur HTTP ${response.status}`)
    }
    if (activeResource === 'artists') setArtists([])
    setDialog(null)
    setRequestNumber((number) => number + 1)
  }

  async function deleteRecord(item) {
    const response = await fetch(`${selectedResource.endpoint}/${item.id}`, { method: 'DELETE' })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.message || `Erreur HTTP ${response.status}`)
    }
    if (activeResource === 'artists') setArtists([])
    setDialog(null)
    setRequestNumber((number) => number + 1)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#accueil" aria-label="Conso, accueil">
          <span className="brand-mark"><Disc3 size={19} strokeWidth={2.2} /></span>
          <span>conso<span className="brand-dot">.</span></span>
        </a>
        <div className={`connection ${apiOnline ? 'is-online' : error ? 'is-offline' : ''}`}>
          {apiOnline ? <Signal size={15} /> : <SignalZero size={15} />}
          <span>{loading ? 'Connexion…' : error ? 'API indisponible' : 'API connectée'}</span>
          <span className="connection-light" />
        </div>
      </header>

      <div className="workspace" id="accueil">
        <aside className="sidebar" aria-label="Ressources API">
          <p className="eyebrow">Espace de travail</p>
          <p className="sidebar-title">Catalogue</p>
          <nav className="resource-nav" aria-label="Choisir une ressource">
            {resources.map(({ id, label, icon: Icon }) => (
              <button
                className={`nav-item ${activeResource === id ? 'active' : ''}`}
                key={id}
                onClick={() => {
                  setActiveResource(id)
                  setQuery('')
                }}
                aria-current={activeResource === id ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{label}</span>
                <ChevronRight className="nav-chevron" size={15} />
              </button>
            ))}
          </nav>
          <div className="sidebar-foot">
            <span className="api-label">SOURCE</span>
            <code>localhost:3000</code>
            <span className="api-route">API REST · Go / Fiber</span>
          </div>
        </aside>

        <section className="content" aria-labelledby="page-title">
          <div className="page-heading">
            <div>
              <div className="breadcrumb"><span>Catalogue</span><ChevronRight size={13} /><span>{selectedResource.label}</span></div>
              <h1 id="page-title">{selectedResource.label}<span className="title-period">.</span></h1>
              <p className="page-caption">Données servies par ton API Go.</p>
            </div>
            <div className="heading-actions">
              <button className="add-button" onClick={() => setDialog({ mode: 'create' })} disabled={loading || Boolean(error)}>
                <Plus size={16} /><span>Ajouter</span>
              </button>
              <button
                className="refresh-button"
                onClick={() => setRequestNumber((number) => number + 1)}
                disabled={loading}
                title="Actualiser les données"
              >
                <RefreshCw size={16} className={loading ? 'spin' : ''} />
                <span>Actualiser</span>
              </button>
            </div>
          </div>

          {error && (
            <section className="error-banner" role="alert">
              <span className="error-icon"><AlertCircle size={19} /></span>
              <div className="error-copy">
                <strong>Impossible de charger les données</strong>
                <p>{error} Vérifie que le serveur Go tourne sur le port 3000.</p>
              </div>
              <button className="retry-button" onClick={() => setRequestNumber((number) => number + 1)}>
                Réessayer
              </button>
            </section>
          )}

          <div className="data-toolbar">
            <div className="result-count">
              <span className="count-number">{loading ? '—' : filteredRows.length.toString().padStart(2, '0')}</span>
              <span>{filteredRows.length === 1 ? 'résultat' : 'résultats'}</span>
            </div>
            <label className="search-box">
              <Search size={16} />
              <input
                type="search"
                placeholder={`Rechercher ${selectedResource.label.toLocaleLowerCase('fr')}…`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={`Rechercher dans ${selectedResource.label.toLocaleLowerCase('fr')}`}
              />
              <kbd>/</kbd>
            </label>
            <button className="sort-button" type="button" title="Tri par identifiant">
              <ArrowDownUp size={15} />
              <span>ID</span>
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="id-column">ID</th>
                  {activeResource === 'artists' && <><th>Nom</th><th>Genre</th></>}
                  {activeResource === 'concerts' && <><th>Date</th><th>Artiste</th><th>Réf. artiste</th></>}
                  {activeResource === 'venues' && <><th>Ville</th><th>Pays</th></>}
                  <th className="actions-column">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading && Array.from({ length: activeResource === 'concerts' ? 5 : 4 }, (_, index) => (
                  <tr className="skeleton-row" key={`skeleton-${index}`}>
                    <td><span /></td><td><span /></td><td><span /></td><td><span /></td>
                  </tr>
                ))}
                {!loading && !error && filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td className="id-cell">{String(row.id).padStart(3, '0')}</td>
                    {activeResource === 'artists' && <>
                      <td className="primary-cell">{row.name}</td>
                      <td><span className="genre-tag">{row.genre || 'Non défini'}</span></td>
                    </>}
                    {activeResource === 'concerts' && <>
                      <td className="primary-cell">{formatDate(row.date)}</td>
                      <td>{artists.find((artist) => artist.id === row.artist_id)?.name || 'Artiste inconnu'}</td>
                      <td className="id-cell">{String(row.artist_id).padStart(3, '0')}</td>
                    </>}
                    {activeResource === 'venues' && <>
                      <td className="primary-cell">{row.city}</td>
                      <td>{row.country}</td>
                    </>}
                    <td className="row-actions">
                      <button className="icon-button" type="button" onClick={() => setDialog({ mode: 'edit', item: row })} title="Modifier" aria-label={`Modifier ${row.name || row.city || 'le concert'}`}>
                        <Pencil size={15} />
                      </button>
                      <button className="icon-button delete-icon" type="button" onClick={() => setDialog({ mode: 'delete', item: row })} title="Supprimer" aria-label={`Supprimer ${row.name || row.city || 'le concert'}`}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && !error && filteredRows.length === 0 && (
                  <tr><td className="empty-cell" colSpan={activeResource === 'concerts' ? 5 : 4}>
                    {query ? 'Aucun résultat pour cette recherche.' : 'Aucune donnée à afficher.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>

          <footer className="table-footer">
            <span>Affichage de <strong>{loading ? '—' : filteredRows.length}</strong> sur <strong>{loading ? '—' : rows.length}</strong> entrées</span>
            <span className="updated-at">{lastUpdated ? `Mis à jour à ${lastUpdated.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'En attente des données'} <ResourceIcon size={14} /></span>
          </footer>
        </section>
      </div>
      {dialog && (
        <RecordDialog
          key={`${dialog.mode}-${dialog.item?.id || 'new'}-${activeResource}`}
          resource={selectedResource}
          mode={dialog.mode}
          item={dialog.item}
          artists={artists}
          onClose={() => setDialog(null)}
          onSave={saveRecord}
          onDelete={deleteRecord}
        />
      )}
    </main>
  )
}

export default App
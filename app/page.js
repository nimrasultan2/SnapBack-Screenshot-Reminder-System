'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Upload, Folder, FolderOpen, Plus, X, Trash2, Bell, Check, Search, Zap } from 'lucide-react'

export default function Home() {
  const [screenshots, setScreenshots] = useState([])
  const [folders, setFolders] = useState([])
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [pendingFile, setPendingFile] = useState(null)
  const [manualTitle, setManualTitle] = useState('')
  const [manualNote, setManualNote] = useState('')
  const [useAI, setUseAI] = useState(true)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [uploadFolderId, setUploadFolderId] = useState('')
  const [reminders, setReminders] = useState([])
  const [showReminders, setShowReminders] = useState(true)

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    const [{ data: shots }, { data: folds }] = await Promise.all([
      supabase.from('screenshots').select('*').order('created_at', { ascending: false }),
      supabase.from('folders').select('*').order('created_at', { ascending: true })
    ])
    const allShots = shots || []
    setScreenshots(allShots)
    setFolders(folds || [])
    const unreviewed = allShots.filter(s => !s.reviewed)
    const shuffled = unreviewed.sort(() => 0.5 - Math.random()).slice(0, 3)
    setReminders(shuffled)
  }

  function handleFileSelect(e) {
    const file = e.target.files[0]
    if (!file) return
    setPendingFile(file)
    setManualTitle('')
    setManualNote('')
    setUseAI(true)
    setUploadFolderId(selectedFolder || '')
    setShowUploadModal(true)
    e.target.value = ''
  }

  async function handleConfirmUpload() {
    if (!pendingFile) return
    setUploading(true)
    setShowUploadModal(false)
    const formData = new FormData()
    formData.append('file', pendingFile)
    formData.append('manualTitle', manualTitle)
    formData.append('manualNote', manualNote)
    formData.append('useAI', useAI)
    formData.append('folderId', uploadFolderId)
    const res = await fetch('/api/upload', { method: 'POST', body: formData })
    const result = await res.json()
    if (result.success) fetchAll()
    setUploading(false)
    setPendingFile(null)
  }

  async function createFolder() {
    if (!newFolderName.trim()) return
    await supabase.from('folders').insert({ name: newFolderName.trim() })
    setNewFolderName('')
    setShowNewFolder(false)
    fetchAll()
  }

  async function deleteFolder(id) {
    if (!confirm('Delete this folder? Screenshots inside will be unfoldered.')) return
    await supabase.from('folders').delete().eq('id', id)
    if (selectedFolder === id) setSelectedFolder(null)
    fetchAll()
  }

  async function deleteScreenshot(e, id, imageUrl) {
    e.stopPropagation()
    if (!confirm('Delete this screenshot?')) return
    const filename = imageUrl.split('/').pop()
    await supabase.storage.from('screenshots').remove([filename])
    await supabase.from('screenshots').delete().eq('id', id)
    setSelected(null)
    fetchAll()
  }

  async function markReviewed(e, id) {
    e.stopPropagation()
    await supabase.from('screenshots').update({ reviewed: true }).eq('id', id)
    setReminders(prev => prev.filter(r => r.id !== id))
    if (selected?.id === id) setSelected({ ...selected, reviewed: true })
  }

  const filtered = screenshots
    .filter(s => !selectedFolder || s.folder_id === selectedFolder)
    .filter(s =>
      s.title?.toLowerCase().includes(search.toLowerCase()) ||
      s.summary?.toLowerCase().includes(search.toLowerCase()) ||
      s.tags?.some(t => t.toLowerCase().includes(search.toLowerCase()))
    )

  const unreviewedCount = screenshots.filter(s => !s.reviewed).length

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', sans-serif; background: #f9f9fb; color: #1a1a2e; }

        .layout { display: flex; min-height: 100vh; }

        .sidebar { width: 220px; min-width: 220px; background: white; border-right: 1px solid #e5e7eb; display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
        .sidebar-logo { font-size: 1rem; font-weight: 700; color: #1a1a2e; padding: 0 16px; height: 57px; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #e5e7eb; margin-bottom: 12px; flex-shrink: 0; }
        .sidebar-logo-icon { width: 26px; height: 26px; background: #1a1a2e; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; color: white; }
        .sidebar-label { font-size: 0.65rem; font-weight: 600; color: #9ca3af; letter-spacing: 0.1em; text-transform: uppercase; padding: 0 16px; margin-bottom: 6px; }
        .folder-item { display: flex; align-items: center; justify-content: space-between; padding: 8px 16px; cursor: pointer; transition: all 0.15s; font-size: 0.82rem; color: #4b5563; }
        .folder-item:hover { background: #f9f9fb; }
        .folder-item.active { background: #f0f0ff; color: #1a1a2e; font-weight: 500; }
        .folder-item-left { display: flex; align-items: center; gap: 8px; }
        .folder-delete { opacity: 0; color: #ef4444; cursor: pointer; padding: 2px; border-radius: 4px; display: flex; align-items: center; }
        .folder-item:hover .folder-delete { opacity: 1; }
        .new-folder-btn { display: flex; align-items: center; gap: 6px; padding: 8px 16px; font-size: 0.82rem; color: #9ca3af; cursor: pointer; transition: color 0.15s; margin-top: 4px; }
        .new-folder-btn:hover { color: #667eea; }
        .new-folder-input { margin: 4px 12px; display: flex; gap: 6px; }
        .new-folder-input input { flex: 1; border: 1px solid #e5e7eb; border-radius: 6px; padding: 6px 10px; font-size: 0.78rem; font-family: 'Inter', sans-serif; outline: none; }
        .new-folder-input input:focus { border-color: #667eea; }
        .new-folder-input button { background: #1a1a2e; color: white; border: none; border-radius: 6px; padding: 6px 10px; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; }
        .badge { background: #667eea; color: white; font-size: 0.6rem; font-weight: 700; padding: 1px 6px; border-radius: 20px; margin-left: 4px; }

        .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .navbar { background: rgba(255,255,255,0.8); backdrop-filter: blur(12px); border-bottom: 1px solid #e5e7eb; border-left: 1px solid #e5e7eb; padding: 0 32px; height: 57px; display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 100; flex-shrink: 0; }
        .upload-btn { background: #1a1a2e; color: white; border: none; padding: 8px 18px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.82rem; font-weight: 500; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; gap: 6px; position: relative; overflow: hidden; }
        .upload-btn:hover { background: #2d2d4e; transform: translateY(-1px); box-shadow: 0 4px 12px rgba(26,26,46,0.2); }
        .upload-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }

        .hero { padding: 48px 32px 40px; border-bottom: 1px solid #e5e7eb; background: white; }
        .hero h1 { font-size: 2.6rem; font-weight: 700; line-height: 1.1; color: #1a1a2e; margin-bottom: 12px; letter-spacing: -0.03em; }
        .hero h1 em { font-style: normal; background: linear-gradient(135deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .hero p { font-size: 0.95rem; color: #6b7280; max-width: 400px; line-height: 1.6; margin-bottom: 24px; }
        .hero-upload-btn { background: #1a1a2e; color: white; border: none; padding: 12px 24px; border-radius: 10px; font-family: 'Inter', sans-serif; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; gap: 8px; position: relative; overflow: hidden; }
        .hero-upload-btn:hover { background: #2d2d4e; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(26,26,46,0.25); }
        .hero-upload-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }

        .content { padding: 28px 32px 80px; }

        .reminders-section { background: linear-gradient(135deg, #f0f0ff, #faf5ff); border: 1px solid #e0e0ff; border-radius: 12px; padding: 20px; margin-bottom: 28px; }
        .reminders-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
        .reminders-title { font-size: 0.85rem; font-weight: 700; color: #4338ca; display: flex; align-items: center; gap: 8px; }
        .reminders-subtitle { font-weight: 400; color: #6366f1; }
        .reminders-dismiss { font-size: 0.72rem; color: #9ca3af; cursor: pointer; display: flex; align-items: center; gap: 4px; }
        .reminders-dismiss:hover { color: #4b5563; }
        .reminders-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
        .reminder-card { background: white; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
        .reminder-card img { width: 100%; height: 100px; object-fit: cover; display: block; border-bottom: 1px solid #f3f4f6; }
        .reminder-body { padding: 10px 12px; }
        .reminder-title { font-size: 0.78rem; font-weight: 600; color: #1a1a2e; margin-bottom: 8px; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
        .reminder-actions { display: flex; gap: 6px; }
        .btn-done { flex: 1; background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; padding: 5px 8px; border-radius: 6px; font-family: 'Inter', sans-serif; font-size: 0.7rem; font-weight: 600; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 4px; }
        .btn-done:hover { background: #dcfce7; }
        .btn-view { flex: 1; background: #f9f9fb; color: #4b5563; border: 1px solid #e5e7eb; padding: 5px 8px; border-radius: 6px; font-family: 'Inter', sans-serif; font-size: 0.7rem; font-weight: 500; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 4px; }
        .btn-view:hover { background: #f3f4f6; }

        .search-wrap { position: relative; margin-bottom: 24px; }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: #9ca3af; pointer-events: none; }
        .search-input { width: 100%; background: white; border: 1px solid #e5e7eb; color: #1a1a2e; padding: 11px 18px 11px 40px; border-radius: 10px; font-family: 'Inter', sans-serif; font-size: 0.875rem; outline: none; transition: all 0.15s; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
        .search-input::placeholder { color: #9ca3af; }
        .search-input:focus { border-color: #667eea; box-shadow: 0 0 0 3px rgba(102,126,234,0.1); }

        .grid-label { font-size: 0.75rem; font-weight: 500; color: #9ca3af; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 16px; }
        .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }

        .card { background: white; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; cursor: pointer; transition: all 0.2s; box-shadow: 0 1px 3px rgba(0,0,0,0.06); position: relative; }
        .card:hover { border-color: #d1d5db; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.1); }
        .card img { width: 100%; height: 150px; object-fit: cover; display: block; border-bottom: 1px solid #f3f4f6; }
        .card-body { padding: 14px; }
        .card-title { font-size: 0.88rem; font-weight: 600; color: #1a1a2e; margin-bottom: 5px; line-height: 1.4; }
        .card-summary { font-size: 0.75rem; color: #6b7280; line-height: 1.6; margin-bottom: 10px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .tags { display: flex; flex-wrap: wrap; gap: 5px; }
        .tag { background: #f3f4f6; color: #4b5563; font-size: 0.65rem; font-weight: 500; padding: 2px 8px; border-radius: 20px; }
        .reviewed-badge { position: absolute; top: 8px; right: 8px; background: #16a34a; color: white; font-size: 0.6rem; font-weight: 700; padding: 2px 7px; border-radius: 20px; opacity: 0; transition: opacity 0.15s; display: flex; align-items: center; gap: 3px; }
        .card:hover .reviewed-badge { opacity: 1; }
        .card-delete { position: absolute; top: 8px; left: 8px; background: rgba(239,68,68,0.9); color: white; border: none; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.15s; }
        .card:hover .card-delete { opacity: 1; }

        .empty { text-align: center; color: #9ca3af; margin-top: 80px; font-size: 0.875rem; }
        .empty-icon { margin-bottom: 12px; display: flex; justify-content: center; color: #d1d5db; }

        .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; padding: 24px; z-index: 200; backdrop-filter: blur(4px); }
        .modal { background: white; border-radius: 16px; max-width: 640px; width: 100%; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 80px rgba(0,0,0,0.2); }
        .modal-img { width: 100%; border-radius: 16px 16px 0 0; display: block; }
        .modal-body { padding: 28px; }
        .modal h2 { font-size: 1.4rem; font-weight: 700; color: #1a1a2e; margin-bottom: 10px; }
        .modal-summary { font-size: 0.85rem; color: #6b7280; line-height: 1.7; margin-bottom: 16px; }
        .raw-text { background: #f9f9fb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 16px 0; }
        .raw-text-label { font-size: 0.65rem; font-weight: 600; color: #9ca3af; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 8px; }
        .raw-text-content { font-size: 0.78rem; color: #4b5563; line-height: 1.7; white-space: pre-wrap; }
        .modal-actions { display: flex; gap: 10px; margin-top: 8px; }
        .btn-primary { flex: 1; background: #1a1a2e; color: white; border: none; padding: 11px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .btn-primary:hover { background: #2d2d4e; }
        .btn-danger { flex: 1; background: #fef2f2; color: #ef4444; border: 1px solid #fecaca; padding: 11px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 500; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .btn-danger:hover { background: #fee2e2; }
        .btn-secondary { flex: 1; background: #f3f4f6; color: #4b5563; border: none; padding: 11px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 500; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .btn-secondary:hover { background: #e5e7eb; }
        .btn-mark-done { flex: 1; background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; padding: 11px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .btn-mark-done:hover { background: #dcfce7; }

        .upload-modal { background: white; border-radius: 16px; max-width: 480px; width: 100%; padding: 28px; box-shadow: 0 24px 80px rgba(0,0,0,0.2); }
        .upload-modal h3 { font-size: 1.1rem; font-weight: 700; color: #1a1a2e; margin-bottom: 4px; }
        .upload-modal p { font-size: 0.78rem; color: #9ca3af; margin-bottom: 20px; }
        .form-label { font-size: 0.75rem; font-weight: 600; color: #4b5563; margin-bottom: 6px; display: block; letter-spacing: 0.05em; text-transform: uppercase; }
        .form-input { width: 100%; background: #f9f9fb; border: 1px solid #e5e7eb; color: #1a1a2e; padding: 10px 14px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; outline: none; transition: all 0.15s; margin-bottom: 16px; }
        .form-input:focus { border-color: #667eea; box-shadow: 0 0 0 3px rgba(102,126,234,0.1); background: white; }
        .form-textarea { width: 100%; background: #f9f9fb; border: 1px solid #e5e7eb; color: #1a1a2e; padding: 10px 14px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; outline: none; transition: all 0.15s; margin-bottom: 16px; resize: vertical; min-height: 80px; }
        .form-textarea:focus { border-color: #667eea; box-shadow: 0 0 0 3px rgba(102,126,234,0.1); background: white; }
        .form-select { width: 100%; background: #f9f9fb; border: 1px solid #e5e7eb; color: #1a1a2e; padding: 10px 14px; border-radius: 8px; font-family: 'Inter', sans-serif; font-size: 0.85rem; outline: none; margin-bottom: 16px; }
        .ai-toggle { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; padding: 12px 14px; background: #f9f9fb; border-radius: 8px; border: 1px solid #e5e7eb; cursor: pointer; }
        .ai-toggle input { cursor: pointer; accent-color: #667eea; width: 16px; height: 16px; }
        .ai-toggle-text { font-size: 0.82rem; color: #4b5563; }
        .ai-toggle-text strong { color: #1a1a2e; }

        .uploading-pulse { animation: pulse 1.2s infinite; }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>

      <div className="layout">
        <aside className="sidebar">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon"><Zap size={14} /></div>
            Snapback
          </div>
          <div className="sidebar-label">Folders</div>
          <div className={`folder-item ${!selectedFolder ? 'active' : ''}`} onClick={() => setSelectedFolder(null)}>
            <div className="folder-item-left">
              <FolderOpen size={15} /> All Screenshots
            </div>
            {unreviewedCount > 0 && <span className="badge">{unreviewedCount}</span>}
          </div>
          {folders.map(f => (
            <div key={f.id} className={`folder-item ${selectedFolder === f.id ? 'active' : ''}`} onClick={() => setSelectedFolder(f.id)}>
              <div className="folder-item-left"><Folder size={15} /> {f.name}</div>
              <span className="folder-delete" onClick={e => { e.stopPropagation(); deleteFolder(f.id) }}><X size={13} /></span>
            </div>
          ))}
          {showNewFolder ? (
            <div className="new-folder-input">
              <input autoFocus placeholder="Folder name" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createFolder()} />
              <button onClick={createFolder}><Plus size={14} /></button>
            </div>
          ) : (
            <div className="new-folder-btn" onClick={() => setShowNewFolder(true)}>
              <Plus size={14} /> New Folder
            </div>
          )}
        </aside>

        <div className="main">
          <nav className="navbar">
            <div style={{fontSize: '0.9rem', fontWeight: 600, color: '#1a1a2e'}}>
              {selectedFolder ? folders.find(f => f.id === selectedFolder)?.name : 'All Screenshots'}
            </div>
            <label className="upload-btn">
              {uploading ? <span className="uploading-pulse">Analyzing…</span> : <><Upload size={14} /> Upload</>}
              <input type="file" accept="image/*" onChange={handleFileSelect} disabled={uploading} />
            </label>
          </nav>

          {!selectedFolder && !search && (
            <div className="hero">
              <h1>Your screenshots,<br /><em>finally organized.</em></h1>
              <p>Upload work screenshots, add context, and never forget why you saved them.</p>
              <label className="hero-upload-btn">
                {uploading ? <span className="uploading-pulse">Analyzing…</span> : <><Upload size={16} /> Upload Screenshot</>}
                <input type="file" accept="image/*" onChange={handleFileSelect} disabled={uploading} />
              </label>
            </div>
          )}

          <div className="content">
            {!selectedFolder && !search && showReminders && reminders.length > 0 && (
              <div className="reminders-section">
                <div className="reminders-header">
                  <div className="reminders-title">
                    <Bell size={15} /> Remember these? <span className="reminders-subtitle">You saved these but haven't reviewed them yet.</span>
                  </div>
                  <span className="reminders-dismiss" onClick={() => setShowReminders(false)}><X size={13} /> Dismiss</span>
                </div>
                <div className="reminders-grid">
                  {reminders.map(r => (
                    <div key={r.id} className="reminder-card">
                      <img src={r.image_url} alt={r.title} />
                      <div className="reminder-body">
                        <div className="reminder-title">{r.title}</div>
                        <div className="reminder-actions">
                          <button className="btn-done" onClick={e => markReviewed(e, r.id)}><Check size={11} /> Done</button>
                          <button className="btn-view" onClick={() => setSelected(r)}>View</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="search-wrap">
              <Search size={15} className="search-icon" />
              <input className="search-input" type="text" placeholder="Search by title, tag, or keyword..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {filtered.length > 0 && <div className="grid-label">{filtered.length} screenshot{filtered.length !== 1 ? 's' : ''}</div>}
            <div className="grid">
              {filtered.map(s => (
                <div key={s.id} className="card" onClick={() => setSelected(s)}>
                  <button className="card-delete" onClick={e => deleteScreenshot(e, s.id, s.image_url)}><Trash2 size={13} /></button>
                  {s.reviewed && <span className="reviewed-badge"><Check size={9} /> Done</span>}
                  <img src={s.image_url} alt={s.title} />
                  <div className="card-body">
                    <div className="card-title">{s.title}</div>
                    <div className="card-summary">{s.summary}</div>
                    <div className="tags">{s.tags?.map(tag => <span key={tag} className="tag">{tag}</span>)}</div>
                  </div>
                </div>
              ))}
            </div>

            {filtered.length === 0 && (
              <div className="empty">
                <div className="empty-icon"><Zap size={40} /></div>
                {screenshots.length === 0 ? 'Upload your first screenshot to get started' : 'No results found'}
              </div>
            )}
          </div>
        </div>
      </div>

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <img className="modal-img" src={selected.image_url} alt={selected.title} />
            <div className="modal-body">
              <h2>{selected.title}</h2>
              <div className="modal-summary">{selected.summary}</div>
              <div className="tags" style={{marginBottom: '16px'}}>{selected.tags?.map(tag => <span key={tag} className="tag">{tag}</span>)}</div>
              {selected.raw_text && (
                <div className="raw-text">
                  <div className="raw-text-label">Extracted Text</div>
                  <div className="raw-text-content">{selected.raw_text}</div>
                </div>
              )}
              <div className="modal-actions">
                {!selected.reviewed && (
                  <button className="btn-mark-done" onClick={e => markReviewed(e, selected.id)}><Check size={15} /> Mark as Done</button>
                )}
                <button className="btn-danger" onClick={e => deleteScreenshot(e, selected.id, selected.image_url)}><Trash2 size={15} /> Delete</button>
                <button className="btn-secondary" onClick={() => setSelected(null)}><X size={15} /> Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showUploadModal && (
        <div className="overlay" onClick={() => setShowUploadModal(false)}>
          <div className="upload-modal" onClick={e => e.stopPropagation()}>
            <h3>Add Screenshot</h3>
            <p>{pendingFile?.name}</p>
            <label className="form-label">Title</label>
            <input className="form-input" type="text" placeholder="What is this screenshot about?" value={manualTitle} onChange={e => setManualTitle(e.target.value)} />
            <label className="form-label">Note</label>
            <textarea className="form-textarea" placeholder="Why did you save this? What do you need to do with it?" value={manualNote} onChange={e => setManualNote(e.target.value)} />
            <label className="form-label">Save to Folder</label>
            <select className="form-select" value={uploadFolderId} onChange={e => setUploadFolderId(e.target.value)}>
              <option value="">No folder</option>
              {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <label className="ai-toggle">
              <input type="checkbox" checked={useAI} onChange={e => setUseAI(e.target.checked)} />
              <span className="ai-toggle-text"><strong>Analyze with AI</strong> — auto extract tags & summary</span>
            </label>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowUploadModal(false)}><X size={15} /> Cancel</button>
              <button className="btn-primary" onClick={handleConfirmUpload}><Upload size={15} /> Save Screenshot</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
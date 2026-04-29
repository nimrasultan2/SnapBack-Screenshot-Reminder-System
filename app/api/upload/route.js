import { supabase } from '@/lib/supabase'
import { analyzeScreenshot } from '@/lib/gemini'

export async function POST(request) {
  try {
    const formData = await request.formData()
    const file = formData.get('file')
    const manualTitle = formData.get('manualTitle') || ''
    const manualNote = formData.get('manualNote') || ''
    const useAI = formData.get('useAI') === 'true'
    const folderId = formData.get('folderId') || null

    if (!file) return Response.json({ error: 'No file' }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const base64 = Buffer.from(bytes).toString('base64')

    let title = manualTitle
    let summary = manualNote
    let tags = []
    let raw_text = ''

    if (useAI) {
      const analysis = await analyzeScreenshot(base64)
      title = manualTitle || analysis.title
      summary = manualNote ? `${manualNote}\n\n${analysis.summary}` : analysis.summary
      tags = analysis.tags
      raw_text = analysis.raw_text
    }

    const filename = `${Date.now()}-${file.name}`
    const { error: storageError } = await supabase.storage
      .from('screenshots')
      .upload(filename, file)

    if (storageError) throw storageError

    const { data: { publicUrl } } = supabase.storage
      .from('screenshots')
      .getPublicUrl(filename)

    const { data, error } = await supabase
      .from('screenshots')
      .insert({ title, summary, tags, raw_text, image_url: publicUrl, folder_id: folderId || null })
      .select()
      .single()

    if (error) throw error

    return Response.json({ success: true, data })

  } catch (err) {
    console.error('UPLOAD ERROR:', err)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
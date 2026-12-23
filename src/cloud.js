import { createClient } from '@supabase/supabase-js'
const url = 'https://ruzvjfwfpqkjdyieaehy.supabase.co'
const key = 'sb_publishable_mjV25rQ2af8R5sMOT75iMQ_Qz8do8NA'
const client = createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: false } })
const bucket = client.storage.from('andcreate')
async function result(req) {
  const { data, error } = await req
  if (error) throw error
  return data
}
export const session = async () => (await result(client.auth.getSession())).session?.user
export async function enter(email, password, signup) {
  if (!email || password.length < 8)
    throw Error('Escribe tu correo y una contraseña de 8 caracteres o más')
  const { session } = await result(
    signup
      ? client.auth.signUp({ email, password })
      : client.auth.signInWithPassword({ email, password }),
  )
  return session
}
export const logout = () => result(client.auth.signOut({ scope: 'local' }))
export async function google() {
  const { url: login } = await result(
    client.auth.signInWithOAuth({
      provider: 'google',
      options: { skipBrowserRedirect: true, redirectTo: 'andcreate://login' },
    }),
  )
  Android.login(login)
}
export async function googleAvailable() {
  return (await (await fetch(url + '/auth/v1/settings', { headers: { apikey: key } })).json()).external
    .google
}
export const complete = (code) => result(client.auth.exchangeCodeForSession(code))
export async function upload(data) {
  const user = await session(),
    body = new Blob([JSON.stringify(data)], { type: 'application/json' })
  if (body.size > 33554432) throw Error('El proyecto supera los 32 MiB. Expórtalo localmente.')
  const name = data.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 50)
  return result(
    bucket.upload(user.id + '/' + (name || 'Proyecto') + '_' + Date.now() + '.json', body, {
      contentType: 'application/json',
    }),
  )
}
export async function list(user) {
  let rows = [],
    more
  do {
    more = await result(
      bucket.list(user.id, {
        limit: 100,
        offset: rows.length,
        sortBy: { column: 'created_at', order: 'desc' },
      }),
    )
    rows.push(...more)
  } while (more.length === 100)
  return rows
}
export async function download(path) {
  const file = await result(bucket.download(path))
  return JSON.parse(await file.text())
}
export const remove = (path) => result(bucket.remove([path]))

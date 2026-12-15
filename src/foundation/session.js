import { resolveModuleAccess, requiresOrganizationChoice, selectActiveOrganization } from './access.js'
import { platformOrigin } from './navigation.js'

export function getStoredOrganizationId(userId, storage = globalThis.localStorage) {
  if (!userId) return null
  try { return storage.getItem(`dsc-active-org:${userId}`) } catch { return null }
}

export function storeOrganizationId(userId, organizationId, storage = globalThis.localStorage) {
  if (!userId || !organizationId) return
  try { storage.setItem(`dsc-active-org:${userId}`, organizationId) } catch { /* convenience only */ }
}

export function mapOrganization(row) {
  if (!row?.organization_id) return null
  return {
    id: row.organization_id,
    name: row.organization_name || 'Organization',
    slug: row.organization_slug || '',
    type: row.organization_type || 'real',
    capabilities: row.organization_capabilities || {},
    role: row.member_role || 'member',
    isDefault: Boolean(row.is_default),
  }
}

export function createFleetClient(createClient, url, anonKey) {
  return createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
}

export async function completeSignOut(action, navigate) {
  try {
    const result = await action()
    if (!result || result.error || result.ok === false) return false
    navigate()
    return true
  } catch { return false }
}

export async function signOutAndReturn(client) {
  const { error } = await client.auth.signOut()
  if (error) return { ok: false, error }
  globalThis.location.assign(`${platformOrigin()}/`)
  return { ok: true }
}

// Client entry guard improves routing and UX. Backend RLS must independently
// enforce the same organization, entitlement and user boundaries.
// 0013 is authoritative for product entry. Site and action checks stay server-side.
export async function assignedModules(client, organizationId, modules) {
  const results = await Promise.all(modules.filter(row => row.status === 'active').map(async row => {
    const {data,error} = await client.rpc('has_assigned_module', {
      target_organization_id: organizationId, target_module_key: row.key,
    })
    if (error) throw error
    return data === true ? {...row,organizationId,accessSource:'server'} : null
  }))
  return results.filter(Boolean)
}

export async function resolveFleetSession(client, moduleKey, requestedOrganizationId, options = {}) {
  const assignmentMode = options.assignmentMode ?? 'compatibility'
  if (assignmentMode !== 'compatibility' && assignmentMode !== 'explicit' && assignmentMode !== 'server') {
    throw new TypeError('Unknown Deep Site assignment mode')
  }
  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError || !userData?.user) return { state: 'unauthenticated', error: userError || null }
  const user = userData.user
  const { data: orgRows, error: orgError } = await client.rpc('current_user_organizations')
  if (orgError) return { state: 'error', user, error: orgError }
  const organizations = (orgRows || []).map(mapOrganization).filter(Boolean)
  const storedId = getStoredOrganizationId(user.id)
  if (requestedOrganizationId && !organizations.some((org) => String(org.id) === String(requestedOrganizationId))) {
    return { state: 'forbidden', user, organizations }
  }
  if (!requestedOrganizationId && requiresOrganizationChoice(organizations, storedId)) {
    return { state: 'choose_organization', user, organizations }
  }
  const organization = selectActiveOrganization(
    organizations, requestedOrganizationId, storedId)
  if (!organization) return { state: 'no_organization', user, organizations }

  if (assignmentMode === 'server') {
    try {
      const {data,error} = await client.from('platform_modules')
        .select('key,name,description,route,status,sort_order').order('sort_order')
      if (error) throw error
      const modules = await assignedModules(client,organization.id,data || [])
      const module = modules.find(row => row.key === moduleKey)
      if (!module) return { state:'forbidden', user, organization, organizations }
      storeOrganizationId(user.id,organization.id)
      return { state:'authorized', user, organization, organizations, module, modules }
    } catch (error) { return { state:'error', user, organization, organizations, error } }
  }

  const userAccessQuery = assignmentMode === 'explicit'
    ? client.from('organization_user_module_assignments')
      .select('organization_id,user_id,module_key,role,enabled')
      .eq('organization_id', organization.id).eq('user_id', user.id)
    : client.from('user_module_access').select('organization_id,module_key,role,enabled')
      .eq('user_id', user.id).eq('organization_id', organization.id)
  const [membershipResult, moduleResult, entitlementResult, userAccessResult] = await Promise.all([
    client.from('organization_memberships').select('organization_id,platform_role,status')
      .eq('user_id', user.id).eq('organization_id', organization.id).eq('status', 'active'),
    client.from('platform_modules').select('key,name,description,route,status,sort_order'),
    client.from('organization_modules').select('organization_id,module_key,enabled')
      .eq('organization_id', organization.id),
    userAccessQuery,
  ])
  const error = [membershipResult, moduleResult, entitlementResult, userAccessResult]
    .find((result) => result.error)?.error
  if (error) return { state: 'error', user, organization, organizations, error }
  const modules = resolveModuleAccess({
    organizationId: organization.id,
    memberships: membershipResult.data || [],
    modules: moduleResult.data || [],
    organizationModules: entitlementResult.data || [],
    userAccess: userAccessResult.data || [],
    assignmentMode,
  })
  if (!modules.some((module) => module.key === moduleKey)) {
    return { state: 'forbidden', user, organization, organizations }
  }
  storeOrganizationId(user.id, organization.id)
  return { state: 'authorized', user, organization, organizations,
    module: modules.find((module) => module.key === moduleKey), modules }
}

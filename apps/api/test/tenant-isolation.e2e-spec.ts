import fs from 'node:fs'
import path from 'node:path'
import { neon } from '@neondatabase/serverless'

const envCandidates = [path.resolve(process.cwd(), '.env'), path.resolve(__dirname, '../.env')]
const envPath = envCandidates.find((candidate) => fs.existsSync(candidate))

if (envPath) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) continue

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()

    if (!process.env[key] && value) process.env[key] = value
  }
}

const databaseUrl = process.env.DATABASE_URL
const describeWithDatabase = databaseUrl ? describe : describe.skip

describeWithDatabase('Tenant isolation skeleton (e2e)', () => {
  const sql = neon(databaseUrl ?? '')

  it('connects to the seatly_db database', async () => {
    const rows = await sql`SELECT current_database() AS database`

    expect(rows).toHaveLength(1)
    expect(rows[0]?.database).toBe('seatly_db')
  })

  it('seeds three isolated tenants with the expected table counts', async () => {
    const rows = await sql`
      SELECT r.name, count(t.id)::int AS table_count
      FROM restaurants r
      JOIN dining_tables t ON t.restaurant_id = r.id
      WHERE r.name IN ('Quán A - Quota', 'Quán B - Sample', 'Quán C - Tenant')
      GROUP BY r.id, r.name
      ORDER BY r.name ASC
    `

    expect(rows.map((row) => row.name)).toEqual(['Quán A - Quota', 'Quán B - Sample', 'Quán C - Tenant'])
    expect(rows.map((row) => row.table_count)).toEqual([30, 10, 30])
  })

  it('scopes table and order queries by restaurant_id', async () => {
    const restaurants = await sql`
      SELECT id, name FROM restaurants
      WHERE name IN ('Quán A - Quota', 'Quán B - Sample')
    `
    const restaurantA = restaurants.find((row) => row.name === 'Quán A - Quota')
    const restaurantB = restaurants.find((row) => row.name === 'Quán B - Sample')

    expect(restaurantA).toBeDefined()
    expect(restaurantB).toBeDefined()

    const tablesA = await sql`
      SELECT id, restaurant_id FROM dining_tables
      WHERE restaurant_id = ${restaurantA?.id}
    `
    const tablesB = await sql`
      SELECT id FROM dining_tables
      WHERE restaurant_id = ${restaurantB?.id}
    `
    const ordersA = await sql`
      SELECT oi.restaurant_id, s.restaurant_id AS session_restaurant_id
      FROM order_items oi
      JOIN sessions s ON s.id = oi.session_id
      WHERE oi.restaurant_id = ${restaurantA?.id}
    `

    expect(tablesA).toHaveLength(30)
    expect(tablesA.every((row) => row.restaurant_id === restaurantA?.id)).toBe(true)
    expect(tablesA.some((row) => tablesB.some((tableB) => tableB.id === row.id))).toBe(false)
    expect(ordersA.length).toBeGreaterThan(0)
    expect(ordersA.every((row) => row.session_restaurant_id === row.restaurant_id)).toBe(true)
  })

  it('finds the open sample session only under tenant B', async () => {
    const restaurants = await sql`
      SELECT id, name FROM restaurants
      WHERE name IN ('Quán A - Quota', 'Quán B - Sample')
    `
    const restaurantA = restaurants.find((row) => row.name === 'Quán A - Quota')
    const restaurantB = restaurants.find((row) => row.name === 'Quán B - Sample')

    const openSessionsA = await sql`
      SELECT id FROM sessions
      WHERE restaurant_id = ${restaurantA?.id} AND status = 'OPEN'
    `
    const openSessionsB = await sql`
      SELECT s.id, t.name AS table_name
      FROM sessions s
      JOIN dining_tables t ON t.id = s.table_id
      WHERE s.restaurant_id = ${restaurantB?.id} AND s.status = 'OPEN'
    `

    expect(openSessionsA).toHaveLength(0)
    expect(openSessionsB).toHaveLength(1)
    expect(openSessionsB[0]?.table_name).toBe('Bàn 2')
  })
})

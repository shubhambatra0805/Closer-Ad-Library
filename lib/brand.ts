// Only these fields go to the shared brands registry; anything else in the client body is dropped
export function pickBrand(b: any): { name: string | null; page_id: string | null; ig_username: string | null } | null {
  const str = (v: any, max: number) => (typeof v === 'string' || typeof v === 'number') && String(v).trim() && String(v).length <= max ? String(v).trim() : null
  const brand = { name: str(b?.name, 200), page_id: str(b?.page_id, 30), ig_username: str(b?.ig_username, 60) }
  if (brand.page_id && !/^\d+$/.test(brand.page_id)) return null
  return brand.name || brand.page_id ? brand : null
}

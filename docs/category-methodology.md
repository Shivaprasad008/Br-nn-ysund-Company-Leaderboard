# Category Methodology & NACE Industry Classification

## 1. NACE Rev. 2 Standard in Norway (SN 2007)

Norway adopts the European standard **NACE Rev. 2** (*Standard for næringsgruppering*, SN 2007) administered by Statistics Norway (SSB) and registered in Enhetsregisteret.

Every commercial enterprise in Enhetsregisteret is assigned a primary 5-digit industry code (`naeringskode1.kode`) with an official Norwegian title (`naeringskode1.beskrivelse`).

---

## 2. Industry Sectors & Prefix Mapping

The platform defines 7 core business categories configured declaratively in `config/category_config.json`:

| Category ID | Sector Name | NACE Code Prefixes | Representative Activities |
| :--- | :--- | :--- | :--- |
| `software-it` | **Software & IT Services** | `58.2`, `62`, `63` | Software publishing, custom programming, data processing, web hosting, cloud infrastructure. |
| `consulting-professional` | **Consulting & Professional Services** | `69`, `70`, `71`, `74` | Legal services, accounting/auditing, management consulting, architectural & engineering services. |
| `construction-real-estate` | **Construction & Real Estate** | `41`, `42`, `43`, `68` | Residential & commercial building, civil engineering, specialized contracting, real estate letting. |
| `marketing-media` | **Marketing & Media** | `73`, `59`, `60` | Advertising agencies, public relations, film & audio production, broadcasting. |
| `hospitality-restaurants` | **Restaurants & Hospitality** | `55`, `56` | Hotels, accommodation, restaurants, catering, cafes, beverage serving. |
| `retail-ecommerce` | **Retail & E-commerce** | `45`, `46`, `47` | Wholesale trade, retail shops, supermarkets, direct mail/internet retail, vehicle dealerships. |
| `energy-industrial` | **Energy & Industrial** | `06`, `09`, `10`–`33`, `35` | Oil & gas extraction, petroleum refining, manufacturing, industrial machinery, power generation. |
| `other` | **Other Commercial Services** | *Fallback* | All other non-classified commercial activities. |

---

## 3. Classification Algorithm

1. The classifier inspects `naeringskode1.kode` from Enhetsregisteret (e.g. `"62.010"`).
2. It strips whitespace and matches against the prefixes list in priority order.
3. If `"62.010"` starts with prefix `"62"`, it is assigned to `software-it`.
4. If no prefix matches, the entity is assigned to `other` without throwing an error, maintaining 100% classification coverage.

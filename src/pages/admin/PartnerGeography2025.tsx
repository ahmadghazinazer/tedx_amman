import { useId, useState } from 'react';
import type { CSSProperties } from 'react';
import geographyMap from '../../assets/partner-geography-2025.webp';
import type { AudienceModel2025 } from '../../content/audienceModel';
import './PartnerGeography2025.css';

const number = new Intl.NumberFormat('en');
const percentage = new Intl.NumberFormat('en', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MAP_REGIONS = [
  { id: 'north-america', name: 'North America', longitude: -100, latitude: 47, rows: ['us', 'canada'] },
  { id: 'europe', name: 'Europe', longitude: 6, latitude: 49, rows: ['spain', 'uk', 'italy', 'germany'] },
  { id: 'jordan', name: 'Jordan', longitude: 36, latitude: 31, rows: ['jordan'] },
  { id: 'mena', name: 'Four-country MENA group', longitude: 49, latitude: 25, rows: ['mena'] },
  { id: 'sudan', name: 'Sudan', longitude: 30, latitude: 15, rows: ['sudan'] },
] as const;

type MapRegion = typeof MAP_REGIONS[number];
type InternationalId = Exclude<MapRegion['rows'][number], 'jordan'>;
type MapSelection = 'all' | MapRegion['id'] | InternationalId;

const COUNTRY_POSITIONS = {
  us: { latitude: 39, longitude: -99 },
  canada: { latitude: 56, longitude: -106 },
  spain: { latitude: 40, longitude: -4 },
  uk: { latitude: 54, longitude: -2 },
  italy: { latitude: 42, longitude: 12 },
  germany: { latitude: 51, longitude: 10 },
} as const;

type Coordinate = { readonly longitude: number; readonly latitude: number };

function countryPosition(id: MapSelection): Coordinate | undefined {
  return Object.entries(COUNTRY_POSITIONS).find(([country]) => country === id)?.[1];
}

function position(location: Coordinate): CSSProperties {
  // The local Natural Earth base map uses this same equirectangular extent.
  return {
    '--geo-x': `${(location.longitude + 180) / 360 * 100}%`,
    '--geo-y': `${(85 - location.latitude) / 144 * 100}%`,
  } as CSSProperties;
}

function measure(count: number, total: number) {
  return total ? percentage.format(count / total) : '—';
}

export function PartnerGeography2025({ model }: { model: AudienceModel2025 }) {
  const [selected, setSelected] = useState<MapSelection>('all');
  const mapHeading = useId();
  const mapDetail = useId();
  const countryHeading = useId();
  const jordan = model.geography.find(row => row.id === 'jordan');
  const mena = model.international.find(row => row.id === 'mena');
  const international = model.international.reduce((total, row) => total + row.count, 0);
  const regions = MAP_REGIONS.find(region => region.id === selected);
  const exact = model.international.find(row => row.id === selected);
  const selectedRows = regions
    ? model.international.filter(row => regions.rows.some(id => id === row.id))
    : exact ? [exact] : [];
  const selectedCount = selected === 'all'
    ? model.total
    : selected === 'jordan' ? jordan?.count ?? 0 : selectedRows.reduce((total, row) => total + row.count, 0);
  const selectedName = selected === 'all' ? 'All locations' : exact?.label ?? regions?.name;
  const internationalShare = measure(international, model.total);
  const selectedCountryPosition = countryPosition(selected);

  function isHighlighted(region: MapRegion) {
    return selected === region.id || region.rows.some(id => id === selected);
  }

  function selectCountry(id: string) {
    const country = MAP_REGIONS.flatMap(region => region.rows).find(row => row === id);
    if (country) setSelected(country);
  }

  return (
    <div className="p25-geo">
      <dl className="p25-geo__stats" aria-label="Audience totals by geography">
        <div>
          <dt>Jordan</dt>
          <dd>{number.format(jordan?.count ?? 0)}</dd>
          <dd>{measure(jordan?.count ?? 0, model.total)} of all attendees</dd>
        </div>
        <div>
          <dt>Outside Jordan</dt>
          <dd>{number.format(international)}</dd>
          <dd>{internationalShare} of all attendees</dd>
        </div>
        <div>
          <dt>Four-country MENA group</dt>
          <dd>{number.format(mena?.count ?? 0)}</dd>
          <dd>{measure(mena?.count ?? 0, international)} of attendees outside Jordan</dd>
        </div>
      </dl>

      <section className="p25-geo__explorer" aria-labelledby={mapHeading}>
        <div className="p25-geo__map-panel">
          <h3 id={mapHeading}>Explore geographic reach</h3>
          <div className="p25-geo__map">
            <div className="p25-geo__map-surface" role="group" aria-label="World map of audience participation">
              <img src={geographyMap} alt="" width="1200" height="480" loading="lazy" decoding="async" />
              {MAP_REGIONS.map(region => {
                const highlighted = isHighlighted(region);
                return (
                  <div key={region.id} className="p25-geo__pin" style={position(region)} data-region={region.id} data-highlighted={highlighted}>
                    <span className="p25-geo__dot" aria-hidden="true" />
                    <button
                      type="button"
                      className="p25-geo__marker"
                      aria-label={`Select ${region.name} on the map`}
                      aria-pressed={selected === region.id}
                      aria-controls={mapDetail}
                      title={region.name}
                      onClick={() => setSelected(region.id)}
                    >
                      <span className="p25-geo__dot" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
              {selectedCountryPosition && (
                <span className="p25-geo__country-point" style={position(selectedCountryPosition)} aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="p25-geo__choices" role="group" aria-label="Select a geographic group">
            <button type="button" aria-pressed={selected === 'all'} aria-controls={mapDetail} onClick={() => setSelected('all')}>All locations</button>
            {MAP_REGIONS.map(region => (
              <button
                type="button"
                key={region.id}
                data-region={region.id}
                data-highlighted={isHighlighted(region)}
                aria-pressed={selected === region.id}
                aria-controls={mapDetail}
                onClick={() => setSelected(region.id)}
              >
                {region.name}
              </button>
            ))}
          </div>
        </div>
        <div className="p25-geo__selection" id={mapDetail} aria-live="polite" aria-atomic="true">
          <h4>{selectedName}</h4>
          <p className="p25-geo__count">{number.format(selectedCount)}<span>Attendees</span></p>
          <p>{measure(selectedCount, model.total)} of {number.format(model.total)} total</p>
          {selectedRows.length > 0 && (
            <p>{measure(selectedCount, international)} of {number.format(international)} outside Jordan</p>
          )}
          {selected === 'all' && (
            <p className="p25-geo__context">{model.namedForeignCountries} named countries outside Jordan</p>
          )}
          {selectedRows.length > 1 && (
            <ul>
              {selectedRows.map(row => (
                <li key={row.id}><span>{row.label}</span><strong>{number.format(row.count)}</strong></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="p25-geo__countries" aria-labelledby={countryHeading}>
        <h3 id={countryHeading}>International participation by country or group</h3>
        <p>Select a country or group to highlight it on the map.</p>
        <table aria-labelledby={countryHeading}>
          <thead>
            <tr>
              <th scope="col">Country or group</th>
              <th scope="col">Attendees</th>
              <th scope="col">Share of {number.format(international)} outside Jordan</th>
              <th scope="col">Share of {number.format(model.total)} total</th>
            </tr>
          </thead>
          <tbody>
            {model.international.map(row => (
              <tr key={row.id} data-highlighted={selectedRows.includes(row)}>
                <th scope="row">
                  <button type="button" onClick={() => selectCountry(row.id)} aria-pressed={selected === row.id} aria-controls={mapDetail}>{row.label}</button>
                </th>
                <td>{number.format(row.count)}</td>
                <td>{measure(row.count, international)}</td>
                <td>{measure(row.count, model.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Outside Jordan</th>
              <td>{number.format(international)}</td>
              <td>{measure(international, international)}</td>
              <td>{internationalShare}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <p className="p25-geo__note">
        <a href="https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/" target="_blank" rel="noreferrer">Map by Natural Earth</a>
      </p>
    </div>
  );
}

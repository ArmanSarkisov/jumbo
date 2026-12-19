import type L from 'leaflet'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'
import { formatOpeningStatusSummary, type TranslatorFn } from '~/utils/openingStatus'

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function createStorePinIcon(
  leaflet: typeof L,
  isOpen: boolean,
  isSelected: boolean,
): L.DivIcon {
  const size = isSelected ? 34 : 26
  const fill = isSelected ? '#1A1A1A' : '#FDC513'
  const stroke = isSelected ? '#FDC513' : '#1A1A1A'
  const dot = isOpen ? '#146C2E' : '#991B1B'

  return leaflet.divIcon({
    className: 'jumbo-map-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14 2C8.48 2 4 6.48 4 12C4 18.75 14 26 14 26C14 26 24 18.75 24 12C24 6.48 19.52 2 14 2Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="14" cy="11.5" r="4" fill="${dot}" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>`,
  })
}

export function buildStorePopupHtml(pin: StoreMapPinItem, translate: TranslatorFn): string {
  const summary = formatOpeningStatusSummary(
    {
      isOpen: pin.isOpen,
      hasOpeningHours: pin.hasOpeningHours,
      closesAt: pin.closesAt,
      nextOpening: pin.nextOpening,
    },
    translate,
  )

  const badgeStyle =
    summary.tone === 'open'
      ? 'background:#E8F5EC;color:#146C2E;'
      : summary.tone === 'closed'
        ? 'background:#FEF2F2;color:#991B1B;'
        : 'background:#F3F4F6;color:#525252;'

  return `
    <div style="min-width:210px;max-width:260px;">
      <p style="margin:0 0 4px;font-weight:800;font-size:14px;color:#1A1A1A;line-height:1.3;">
        ${escapeHtml(pin.name)}
      </p>
      <p style="margin:0 0 8px;font-size:12px;color:#525252;line-height:1.4;">
        ${escapeHtml(pin.formattedAddress)}
      </p>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:10px;">
        <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;${badgeStyle}">
          ${escapeHtml(summary.badgeLabel)}
        </span>
        ${
          summary.detailLabel
            ? `<span style="font-size:11px;font-weight:600;color:#525252;">${escapeHtml(summary.detailLabel)}</span>`
            : ''
        }
      </div>
      <button
        type="button"
        data-open-store-id="${escapeHtml(pin.storeId)}"
        style="width:100%;cursor:pointer;border:none;border-radius:8px;background:#FDC513;color:#1A1A1A;font-weight:700;font-size:12px;padding:7px 10px;"
      >
        ${escapeHtml(translate('map.openDetails'))}
      </button>
    </div>
  `
}

export function hasPinStatusChanged(prev: StoreMapPinItem, next: StoreMapPinItem): boolean {
  return (
    prev.isOpen !== next.isOpen ||
    prev.closesAt !== next.closesAt ||
    prev.nextOpening?.relation !== next.nextOpening?.relation ||
    prev.nextOpening?.opensAt !== next.nextOpening?.opensAt ||
    prev.nextOpening?.dayOfWeek !== next.nextOpening?.dayOfWeek
  )
}

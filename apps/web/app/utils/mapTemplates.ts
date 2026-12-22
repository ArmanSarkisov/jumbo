import type L from 'leaflet'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'
import {
  formatOpeningStatusSummary,
  type OpeningDisplayState,
  type TranslatorFn,
} from '~/utils/openingStatus'

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = text
  return el
}

const PIN_DOT_COLOR: Record<OpeningDisplayState, string> = {
  open: 'var(--color-jumbo-open)',
  closed: 'var(--color-jumbo-closed)',
  unknown: 'var(--color-jumbo-muted)',
}

export function createStorePinIcon(
  leaflet: typeof L,
  displayState: OpeningDisplayState,
  isSelected: boolean,
): L.DivIcon {
  const size = isSelected ? 34 : 26
  const fill = isSelected ? 'var(--color-jumbo-ink)' : 'var(--color-jumbo-yellow)'
  const stroke = isSelected ? 'var(--color-jumbo-yellow)' : 'var(--color-jumbo-ink)'
  const dot = PIN_DOT_COLOR[displayState]

  return leaflet.divIcon({
    className: `jumbo-map-pin jumbo-map-pin--${displayState}`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14 2C8.48 2 4 6.48 4 12C4 18.75 14 26 14 26C14 26 24 18.75 24 12C24 6.48 19.52 2 14 2Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="14" cy="11.5" r="4" fill="${dot}" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>`,
  })
}

export function createStorePopupElement(
  pin: StoreMapPinItem,
  translate: TranslatorFn,
  onSelectStore: (storeId: string) => void,
): HTMLDivElement {
  const summary = formatOpeningStatusSummary(
    {
      isOpen: pin.isOpen,
      hasOpeningHours: pin.hasOpeningHours,
      closesAt: pin.closesAt,
      nextOpening: pin.nextOpening,
    },
    translate,
  )

  const root = document.createElement('div')
  root.className = 'jumbo-map-popup'

  root.append(
    createTextElement('p', 'jumbo-map-popup__title', pin.name),
    createTextElement('p', 'jumbo-map-popup__address', pin.formattedAddress),
  )

  const statusRow = document.createElement('div')
  statusRow.className = 'jumbo-map-popup__status'
  statusRow.append(
    createTextElement(
      'span',
      `jumbo-map-popup__badge jumbo-map-popup__badge--${summary.tone}`,
      summary.badgeLabel,
    ),
  )
  if (summary.detailLabel) {
    statusRow.append(createTextElement('span', 'jumbo-map-popup__detail', summary.detailLabel))
  }

  const button = createTextElement('button', 'jumbo-map-popup__cta', translate('map.openDetails'))
  button.type = 'button'
  button.addEventListener('click', () => onSelectStore(pin.storeId))

  root.append(statusRow, button)
  return root
}

export function hasPinStatusChanged(prev: StoreMapPinItem, next: StoreMapPinItem): boolean {
  return (
    prev.isOpen !== next.isOpen ||
    prev.hasOpeningHours !== next.hasOpeningHours ||
    prev.closesAt !== next.closesAt ||
    prev.nextOpening?.relation !== next.nextOpening?.relation ||
    prev.nextOpening?.opensAt !== next.nextOpening?.opensAt ||
    prev.nextOpening?.dayOfWeek !== next.nextOpening?.dayOfWeek
  )
}

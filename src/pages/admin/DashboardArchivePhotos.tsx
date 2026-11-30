import { useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { archivePhotos2025 } from '../../content/archivePhotos2025';
import './DashboardArchivePhotos.css';

export function DashboardArchivePhotos() {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const photos = expanded ? archivePhotos2025 : archivePhotos2025.slice(0, 6);
  const selectedPhoto = selectedIndex === null ? null : archivePhotos2025[selectedIndex];

  function openPhoto(index: number, button: HTMLButtonElement) {
    opener.current = button;
    setSelectedIndex(index);
    dialog.current?.showModal();
  }

  function movePhoto(direction: number) {
    setSelectedIndex(index => index === null ? null : (index + direction + archivePhotos2025.length) % archivePhotos2025.length);
  }

  return <section className="p25-archive-photos" aria-labelledby={id + '-heading'}>
    <h3 id={id + '-heading'}>2025 in pictures</h3>
    <div id={id + '-grid'} className="p25-archive-photos__grid">
      {photos.map((photo, index) => <button type="button" key={photo.image} className="p25-archive-photos__tile"
        aria-label={'View photo: ' + photo.title} aria-haspopup="dialog" onClick={event => openPhoto(index, event.currentTarget)}>
        <img src={photo.image} alt={photo.alt} loading="lazy" decoding="async" width={photo.width ?? 2048} height={photo.height ?? 1365}
          style={{ objectPosition: photo.thumbnailPosition }} />
        <span>{photo.title}</span>
      </button>)}
    </div>
    <div className="p25-archive-photos__action">
      <button type="button" className="p25-button p25-button--quiet" aria-expanded={expanded} aria-controls={id + '-grid'}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Show selected photographs' : 'Explore all ' + archivePhotos2025.length + ' photographs'}
      </button>
    </div>
    <dialog ref={dialog} className="p25-archive-photo-viewer" aria-labelledby={id + '-current'}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onClose={() => {
        setSelectedIndex(null);
        opener.current?.focus({ preventScroll: true });
      }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      <div className="p25-archive-photo-viewer__inner">
        <header>
          <p id={id + '-current'} aria-live="polite" aria-atomic="true">
            <strong>{selectedPhoto?.title}</strong>
            {selectedIndex !== null && <span>{selectedIndex + 1} of {archivePhotos2025.length}</span>}
          </p>
          <button type="button" aria-label="Close photograph" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
        </header>
        {selectedPhoto && <img src={selectedPhoto.image} alt={selectedPhoto.alt} />}
        <footer>
          <button type="button" aria-label="Previous photograph" onClick={() => movePhoto(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
          <span>TEDxAmman 2025</span>
          <button type="button" aria-label="Next photograph" onClick={() => movePhoto(1)}><ChevronRight size={20} aria-hidden="true" /></button>
        </footer>
      </div>
    </dialog>
  </section>;
}

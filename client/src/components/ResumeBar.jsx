import { readLastPage } from '../lib/ayat.js';
import { ar, surahOfPage } from '../lib/progress.js';

// التطبيق يفتح على آخر صفحة وقف عندها، مش على الأول.
export default function ResumeBar({ navigate, surahs }) {
  const last = readLastPage();
  const surah = last ? surahOfPage(surahs, last.page) : null;
  if (!last) return null;
  return (
    <button type="button" className="resume-bar" onClick={() => navigate(`#/read/${last.page}`)}>
      <span className="resume-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 4.5h9.5A3.5 3.5 0 0118 8v11.5H8.5A3.5 3.5 0 015 16z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M8.5 8.5h6M8.5 12h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </span>
      <span className="resume-text">
        <strong>كمّل من حيث وقفت</strong>
        <em>{surah ? `${surah.name_ar} · ` : ''}صفحة {ar(last.page)}</em>
      </span>
      <span className="resume-go" aria-hidden="true">←</span>
    </button>
  );
}

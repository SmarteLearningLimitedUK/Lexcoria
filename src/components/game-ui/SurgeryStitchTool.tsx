import press from '../../assets/action/sentence-surgery/royal-stitch-press.webp';

export default function SurgeryStitchTool() {
  return <svg className="surgery-stitch-tool" viewBox="0 0 720 678" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <image href={press} width="720" height="678" />
    <path className="surgery-stitch-gem" d="M521 178l13 11v15l-12 10l-13-10v-15z" fill="#e0faff" stroke="#a4eeff" strokeWidth="3" />
    <path className="surgery-stitch-thread" d="M506 405Q426 399 304 410" fill="none" stroke="#fff3bb" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 7" />
  </svg>;
}

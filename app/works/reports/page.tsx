import {SiteShell} from '@/components/site-shell';

export default function ReportsPage() {
  return (
    <SiteShell>
      <main className="collection-page">
        <p className="eyebrow">REPORT ARCHIVE</p>
        <h1>汇报材料</h1>
        <p>目前没有公开的汇报材料。</p>
        <a className="report-back" href="/works">返回作品集</a>
      </main>
    </SiteShell>
  );
}

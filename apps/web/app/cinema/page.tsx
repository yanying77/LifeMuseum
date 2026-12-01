import Link from 'next/link';

export default function CinemaBootstrap() {
  return <main className="museum-page cinema-bootstrap"><span className="section-kicker">HALL 01 / CINEMA</span><h1>影视馆，<br />正在建造。</h1><p>作品目录先用本地测试数据接入；观看记录、影评与媒体备份会在 Sprint 01 完成。</p><Link className="back-link" href="/">← 回到人生博物馆</Link></main>;
}

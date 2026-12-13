/* oxlint-disable nextjs/no-html-link-for-pages -- 入口均指向 public 中的独立静态网页，需要浏览器原生跳转。 */
import { ArrowUpRight } from 'lucide-react';
import { SiteShell } from '@/components/site-shell';

export default function AppsPage() {
  return (
    <SiteShell>
      <main className="collection-page apps-page">
        <p className="eyebrow">APPS · DEMOS · TOOLS</p>
        <h1>
          让一个想法，
          <br />
          变成可以试试的东西。
        </h1>
        <p>
          这里会慢慢收集小程序、在线 Demo
          和实用小工具。每一个小作品都会带着它的由来、简介和访问入口来到这里。
        </p>
        <section className="app-demo-card" aria-labelledby="media-converter-title">
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">本机工具 · 音视频转换</p>
            <h2 id="media-converter-title">格式工坊</h2>
            <p>
              把 FLV、MOV、MKV 等视频转换成 MP4、WebM 或 FLV，也能提取 MP3、WAV、AAC、FLAC 音频。文件留在你的设备上，无需上传。
            </p>
            <p className="app-demo-card__hint">
              单文件小于 1 GB · 建议电脑端使用 · 实际处理能力取决于可用内存
            </p>
            <a className="app-demo-card__link" href="/tools/media-converter/">
              打开格式工坊 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
        <section
          className="app-demo-card vehicle-dispatch-v3-card"
          aria-labelledby="vehicle-dispatch-v3-title"
        >
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">网页版 Demo · V3.0</p>
            <h2 id="vehicle-dispatch-v3-title">行序 · 车辆调度 V3.0</h2>
            <p>
              从用车申请、审批派车到加油维修与车辆档案，切换不同身份，体验完整的车辆调度与多角色管理流程。
            </p>
            <p className="app-demo-card__hint">
              演示账号：wangmin　密码：Demo123! · 刷新恢复演示数据
            </p>
            <a
              className="app-demo-card__link"
              href="/demos/vehicle-dispatch-v3/"
            >
              打开新版演示 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
        <section
          className="app-demo-card vehicle-dispatch-v1-card"
          aria-labelledby="vehicle-dispatch-title"
        >
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">01 · 小程序体验 Demo</p>
            <h2 id="vehicle-dispatch-title">行序 · 车辆调度</h2>
            <p>
              面向组织内部用车场景的微信小程序交互演示，覆盖申请用车、智能派车、归还确认和车辆档案管理等流程。
            </p>
            <p className="app-demo-card__hint">
              演示账号：wangmin　密码：Demo123!
            </p>
            <a className="app-demo-card__link" href="/demos/vehicle-dispatch/">
              打开在线演示 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
        <section
          className="app-demo-card quicksand-demo-card"
          aria-labelledby="quicksand-title"
        >
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">02 · 离线沙盒小游戏</p>
            <h2 id="quicksand-title">流沙模拟器</h2>
            <p>
              画一片黄沙、巧克力、番茄酱或芝士流沙，让方块小人走进去。点地引导小人，放置随机伙伴，观察不同材质的下沉效果，自由玩一场没有输赢的小实验。
            </p>
            <p className="app-demo-card__hint">
              36 × 36 沙盘 · 触屏点地 · 自由涂画 · 伪 3D 视角 · 支持离线
            </p>
            <a className="app-demo-card__link" href="/games/quicksand-simulator/">
              进入流沙模拟器 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
          <div className="quicksand-preview" aria-hidden="true">
            <span className="quicksand-preview__label">
              QUICKSAND LAB / 001
            </span>
            <span className="quicksand-preview__board" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="quicksand-preview__caption">
              小小沙盘，大大好奇。
            </span>
          </div>
        </section>
        <section
          className="app-demo-card garden-demo-card"
          aria-labelledby="garden-defense-title"
        >
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">03 · 离线策略小游戏</p>
            <h2 id="garden-defense-title">花园防线</h2>
            <p>
              收集阳光，用七种植物布置自己的防线；还能调整阳光与射手的攻击方式，在五行草坪上守住三波小怪物。
            </p>
            <p className="app-demo-card__hint">
              种植塔防 · 原创卡通画风 · 支持离线
            </p>
            <a className="app-demo-card__link" href="/games/garden-defense/">
              进入花园 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
          <a
            className="garden-preview"
            href="/games/garden-defense/"
            aria-label="开始玩花园防线"
          >
            <span className="garden-preview__eyebrow">
              GARDEN DEFENSE / 002
            </span>
            <span className="garden-preview__scene" aria-hidden="true">
              <i className="garden-preview__sun">☀</i>
              <i className="garden-preview__flower">✿</i>
              <i className="garden-preview__creature">◕</i>
            </span>
            <span className="garden-preview__caption">
              一格草坪，一场冒险。 ↗
            </span>
          </a>
        </section>
        <section className="app-demo-card" aria-labelledby="marble-title">
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">04 · 离线搭建小游戏</p>
            <h2 id="marble-title">弹珠轨道工坊</h2>
            <p>
              拖放坡道、漏斗和弹簧，为小球搭一条回家的路。自由搭建，挑战六个小关卡，还能保存自己的轨道作品。
            </p>
            <p className="app-demo-card__hint">
              九种玩具零件 · 普通弹簧与弹射器 · 支持离线与作品导出
            </p>
            <a className="app-demo-card__link" href="/games/marble-workshop/">
              进入轨道工坊 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
        <section className="app-demo-card" aria-labelledby="three-cups-water-title">
          <div className="app-demo-card__copy">
            <p className="app-demo-card__eyebrow">05 · 数学益智小游戏</p>
            <h2 id="three-cups-water-title">三杯量水</h2>
            <p>
              用三个大小不同的杯子互相倒水，看看哪一杯能刚好量出题目要的水量。
            </p>
            <p className="app-demo-card__hint">
              10 以内的数字 · 十六道小关卡 · 手机触屏 · 无需登录
            </p>
            <a className="app-demo-card__link" href="/games/three-cups-water/">
              开始量水 <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}

const ROWS: [string, string, string][] = [
  ["🕹", "移動", "電腦：WASD 或方向鍵。手機：按住畫面任何地方拖曳，就是虛擬搖桿。"],
  ["💨", "衝刺", "空白鍵或右下角「衝刺」：0.2 秒內高速移動而且無敵，可以穿過魔物和首領的彈幕。"],
  ["✦", "自動攻擊", "奧術飛彈會自動射向最近的魔物；腳下的守護光環會傷害靠近的魔物。不用按攻擊鍵，專心走位。"],
  ["💎", "經驗晶石", "魔物倒下會掉晶石，靠近就會吸過來。集滿經驗就升級，三選一強化。"],
  ["🌀", "更多武器", "升級時可以學會迴旋飛刃、符文爆彈、天雷咒；再選同一項就會變強。"],
  ["☠", "首領", "第 3、6、9 分鐘出現深淵死靈霸主，會放環形、瞄準、螺旋三種彈幕。"],
  ["👑", "過關", "撐到 10:00，墓園守夜魔王現身，小怪會退散。打倒魔王就淨化墓園！"],
  ["🎥", "鏡頭", "電腦：Q／E 或拖曳滑鼠轉鏡頭，滾輪縮放。移動方向會跟著鏡頭轉。"],
  ["⏸", "暫停", "P 或 Esc；切到別的分頁會自動暫停。"],
];

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal help" onClick={(e) => e.stopPropagation()}>
        <h2>玩法說明</h2>
        <div className="help-rows">
          {ROWS.map(([icon, title, text]) => (
            <div key={title} className="help-row">
              <div className="help-icon">{icon}</div>
              <div>
                <b>{title}</b>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
        <button className="btn primary" onClick={onClose}>
          知道了
        </button>
      </div>
    </div>
  );
}

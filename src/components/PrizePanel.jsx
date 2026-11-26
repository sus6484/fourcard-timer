export default function PrizePanel({ open, prize, editing, canEdit, fontSize, color, onChange }) {
  if (!open) return null

  const text = typeof prize === 'string' ? prize : ''
  const shown = text.trim()
  const textStyle = { fontSize: `${fontSize}px`, color }

  if (editing && canEdit) {
    return (
      <div className="memo-panel">
        <textarea
          className="memo-panel__input"
          value={text}
          placeholder={'1st 1,000,000\n2nd 500,000\n3rd 300,000'}
          style={textStyle}
          onChange={(event) => onChange?.(event.target.value)}
          autoFocus
        />
      </div>
    )
  }

  let emptyLabel = '등록된 상금이 없습니다.'
  if (!shown && canEdit) emptyLabel = '수정으로 이 블라인드의 상금을 저장할 수 있습니다.'
  if (!shown && !canEdit) emptyLabel = '지점 로그인 후 이 블라인드의 상금을 저장할 수 있습니다.'

  return (
    <div className="memo-panel">
      <div
        className={`memo-panel__display prize-panel__display${shown ? '' : ' is-empty'}`}
        style={shown ? textStyle : undefined}
      >
        {shown || emptyLabel}
      </div>
    </div>
  )
}

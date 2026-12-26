// @deepseek-ai/dsh-public-prompt — Client half
// Adds Settings → 公共提示词: one textarea editing $DSH_HOME/PERSONA.md.
window.__ModuleLoader__.load({
  id: '@deepseek-ai/dsh-public-prompt',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useState } = React
    const h = React.createElement

    const buttonStyle = {
      padding: '6px 14px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)',
      background: 'transparent', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer',
      fontSize: 13, fontWeight: 600,
    }

    function PublicPromptSection() {
      const [text, setText] = useState('')
      const [defaultValue, setDefaultValue] = useState('')
      const [path, setPath] = useState('')
      const [status, setStatus] = useState('')
      const [busy, setBusy] = useState(false)
      const [loaded, setLoaded] = useState(false)

      const load = useCallback(async () => {
        setBusy(true)
        try {
          const r = await fetch('/api/public-prompt', { cache: 'no-store' })
          const j = await r.json()
          if (j && j.ok) {
            setText(j.text || '')
            setDefaultValue(j.defaultValue || '')
            setPath(j.path || '')
            setStatus('已加载')
            setLoaded(true)
          } else setStatus('加载失败：' + ((j && j.error) || 'unknown'))
        } catch (e) { setStatus('加载失败：' + (e.message || e)) }
        finally { setBusy(false) }
      }, [])

      useEffect(() => { load() }, [load])

      const save = useCallback(async () => {
        setBusy(true)
        try {
          const r = await fetch('/api/public-prompt', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text }),
          })
          const j = await r.json()
          if (j && j.ok) setStatus('已保存。下一轮对话生效（所有会话共用）。')
          else setStatus('保存失败：' + ((j && j.error) || 'unknown'))
        } catch (e) { setStatus('保存失败：' + (e.message || e)) }
        finally { setBusy(false) }
      }, [text])

      return h('div', { style: { padding: '24px 28px', maxWidth: 860, boxSizing: 'border-box' } },
        h('h2', { style: { margin: '0 0 8px', fontSize: 20, fontWeight: 600 } }, '公共提示词'),
        h('p', { style: { margin: '0 0 6px', fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } },
          '这里的内容是一个全局 systemPrompt section（public-prompt），所有会话共用：QQ 机器人、KVM Live、标准/创造等预设都一样。'),
        h('p', { style: { margin: '0 0 12px', fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
          '保存到 ', h('code', null, path || '~/.dsh/PERSONA.md'), '（chmod 600）。修改后在新的一轮对话生效；不会解析 {{...}} 模板。'),
        h('textarea', {
          value: text, onChange: (e) => { setText(e.target.value); setStatus('') },
          spellCheck: false, rows: 16,
          style: { width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 260, padding: '10px 12px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 13, lineHeight: 1.55,
            borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-base)',
            color: 'var(--dsw-alias-label-primary)', outline: 'none' },
        }),
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' } },
          h('button', { onClick: save, disabled: busy || !loaded, style: buttonStyle }, busy ? '处理中…' : '保存'),
          h('button', { onClick: load, disabled: busy, style: buttonStyle }, '重新加载'),
          h('button', { onClick: () => { setText(defaultValue); setStatus('已填入默认内容；点「保存」后生效。') }, disabled: busy, style: buttonStyle }, '恢复默认内容'),
          h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, status),
        ),
        h('p', { style: { margin: '16px 0 0', fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } },
          'DSH 内置的 harness 身份、工具说明、运行时上下文等其他 systemPrompt sections 仍在；这里只编辑额外的一条公共提示词。'),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'public-prompt', order: 18, label: () => '公共提示词',
        }, PublicPromptSection))
      },
    }
  },
})

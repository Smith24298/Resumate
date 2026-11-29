import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

import { Input } from '../../components/ui/Input'

interface PasswordInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  autoComplete: string
  describedBy?: string
}

export function PasswordInput({
  id,
  value,
  onChange,
  invalid = false,
  autoComplete,
  describedBy,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="ui-input-wrap">
      <Input
        id={id}
        name={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        invalid={invalid}
        aria-describedby={describedBy}
        required
      />
      <button
        type="button"
        className="ui-input-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff size={17} aria-hidden="true" />
        ) : (
          <Eye size={17} aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

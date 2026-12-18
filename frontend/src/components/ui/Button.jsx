import { forwardRef } from 'react'
import { LoaderCircle } from 'lucide-react'

/**
 * variant: primary | secondary | ghost | danger | gold
 * size: sm | md | lg
 * Renders a <button> by default; pass `as={Link}` for navigation.
 * Without children it becomes a square icon button: give it an aria-label.
 */
const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', icon: Icon, iconRight: IconRight, loading = false, block = false, as: Tag = 'button', type = 'button', disabled, className = '', children, ...rest },
  ref,
) {
  const classes = ['ui-btn', `ui-btn--${variant}`, `ui-btn--${size}`, block && 'ui-btn--block', !children && 'ui-btn--icon', className]
    .filter(Boolean)
    .join(' ')
  const iconSize = size === 'sm' ? 16 : 18
  const buttonProps = Tag === 'button' ? { type, disabled: disabled || loading } : {}
  return (
    <Tag ref={ref} className={classes} aria-busy={loading || undefined} {...buttonProps} {...rest}>
      {loading ? <LoaderCircle size={iconSize} className="spin" aria-hidden="true" /> : Icon && <Icon size={iconSize} aria-hidden="true" />}
      {children && <span>{children}</span>}
      {IconRight && !loading && <IconRight size={iconSize} aria-hidden="true" />}
    </Tag>
  )
})

export default Button

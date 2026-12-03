export const MIN_ACCOUNT_PASSWORD_LENGTH = 10

export interface AccountCredentialsValidation {
  valid: boolean
  name: string
}

export function validateAccountCredentials(name: string | undefined, password: string | undefined): AccountCredentialsValidation {
  const trimmedName = name?.trim() ?? ''
  const validName = trimmedName.length > 0
  const validPassword = typeof password === 'string' && password.length >= MIN_ACCOUNT_PASSWORD_LENGTH
  return { valid: validName && validPassword, name: trimmedName }
}

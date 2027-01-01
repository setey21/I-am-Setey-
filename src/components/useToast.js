import { useContext } from 'react'
import { ToastContext } from './ToastContext'

const noopToast = () => {}

export function useToast() {
  return useContext(ToastContext) || { showToast: noopToast }
}

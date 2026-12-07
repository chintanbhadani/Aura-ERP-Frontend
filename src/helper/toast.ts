import { toast, type ToastOptions } from "react-toastify";

const DEFAULT_TOAST_OPTIONS: ToastOptions = {
  position: "bottom-right",
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  closeButton: true,
  style: {
    borderBottom: "none",
  },
};

export const successToast = (message: string) => {
  return toast.success(message, {
    ...DEFAULT_TOAST_OPTIONS,
    autoClose: 5000,
  });
};

export const errorToast = (message: string) => {
  return toast.error(message, {
    ...DEFAULT_TOAST_OPTIONS,
    autoClose: 3000,
  });
};

export const infoToast = (message: string) => {
  return toast.info(message, {
    ...DEFAULT_TOAST_OPTIONS,
    autoClose: 4000,
  });
};

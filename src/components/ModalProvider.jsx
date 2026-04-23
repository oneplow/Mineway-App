import React, { createContext, useContext, useState, useCallback } from 'react';

const ModalContext = createContext();

export function useModal() {
  return useContext(ModalContext);
}

export function ModalProvider({ children }) {
  const [modalState, setModalState] = useState(null);

  const hideModal = useCallback(() => {
    setModalState(null);
  }, []);

  const showAlert = useCallback((title, message, options = {}) => {
    setModalState({
      type: 'alert',
      title,
      message,
      confirmText: options.confirmText || 'OK',
      onConfirm: () => {
        hideModal();
        if (options.onConfirm) options.onConfirm();
      }
    });
  }, [hideModal]);

  const showConfirm = useCallback((title, message, options = {}) => {
    setModalState({
      type: 'confirm',
      title,
      message,
      confirmText: options.confirmText || 'Confirm',
      cancelText: options.cancelText || 'Cancel',
      confirmStyle: options.confirmStyle || 'primary', // 'primary', 'danger'
      onConfirm: () => {
        hideModal();
        if (options.onConfirm) options.onConfirm();
      },
      onCancel: () => {
        hideModal();
        if (options.onCancel) options.onCancel();
      }
    });
  }, [hideModal]);

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      
      {/* Modal Overlay Render */}
      {modalState && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-[var(--card-bg)] border border-[var(--border-subtle)] w-full max-w-sm rounded-[24px] p-6 shadow-2xl animate-fade-up">
            <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">{modalState.title}</h3>
            <p className="text-[var(--text-secondary)] text-sm mb-6 whitespace-pre-wrap leading-relaxed">{modalState.message}</p>
            
            {modalState.type === 'alert' && (
              <div className="flex justify-end mt-2">
                <button 
                  onClick={modalState.onConfirm}
                  className="px-6 py-2.5 rounded-xl bg-mw/10 text-mw hover:bg-mw/20 font-bold transition-colors w-full"
                >
                  {modalState.confirmText}
                </button>
              </div>
            )}

            {modalState.type === 'confirm' && (
              <div className="flex gap-3 mt-2">
                <button 
                  onClick={modalState.onCancel}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--item-bg)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)] font-bold transition-all"
                >
                  {modalState.cancelText}
                </button>
                <button 
                  onClick={modalState.onConfirm}
                  className={`flex-1 px-4 py-2.5 rounded-xl font-bold transition-all ${
                    modalState.confirmStyle === 'danger' 
                      ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20'
                      : 'bg-mw/10 text-mw border border-mw/20 hover:bg-mw/20'
                  }`}
                >
                  {modalState.confirmText}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </ModalContext.Provider>
  );
}

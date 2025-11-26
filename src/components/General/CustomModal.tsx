/* import React from 'react';

interface ModalProps {
  title: string;
  color: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  height?: string;
}

const Modal: React.FC<ModalProps> = ({ title, color, onClose, children, footer, width = "w-[400px]", height = "h-[32rem]" }) => (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center !z-[9999]">
    <div className={`bg-white rounded-lg shadow-xl ${width} ${height}`}>
      <div className={`flex items-center justify-between ${color} px-4 py-2 rounded-t-lg`}>
        <h3 className="text-lg text-center font-semibold text-white">{title}</h3>
        <button onClick={onClose} aria-label="Close" className="text-white hover:text-gray-200">
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            strokeWidth="2"
            stroke="currentColor"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path stroke="none" d="M0 0h24v24H0z" />
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <div className="p-4">{children}</div>
      {footer && <div className="flex justify-center my-4">{footer}</div>}
    </div>
  </div>
);

export default Modal;
 */


import React from 'react';

interface ModalProps {
  title: string;
  color: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
  height?: string;
}

const Modal: React.FC<ModalProps> = ({
  title,
  color,
  onClose,
  children,
  footer,
  width = "w-[400px]",
  height = "h-[32rem]"
}) => (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center !z-[9999]">
    <div className={`bg-white rounded-lg shadow-xl ${width} ${height}`}>
      
      {/* Header */}
      
      <div className={`relative ${color} px-4 py-2 rounded-t-lg flex items-center justify-center`}>
        
        <div className="text-lg font-semibold text-white text-center">{title}</div>
        
        {/* Close Button — absolutely positioned to the right */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 text-white hover:text-gray-200"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            strokeWidth="2"
            stroke="currentColor"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path stroke="none" d="M0 0h24v24H0z" />
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Body */}
      <div className="p-4">{children}</div>

      {/* Footer */}
      {footer && <div className="flex justify-center my-4">{footer}</div>}
    </div>
  </div>
);

export default Modal;
/* 

<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center !z-[9999]">
    <div className={`bg-white rounded-lg shadow-xl ${width} ${height}`}>
      
    
     <div className={`relative ${color} px-4 py-2 rounded-t-lg flex items-center`}>
 
  <div className="text-sm font-semibold text-white flex-1 text-left">
    REF4548414515440
  </div>


  <div className="absolute left-1/2 transform -translate-x-1/2 text-lg font-semibold text-white">
    {title}
  </div>


*/
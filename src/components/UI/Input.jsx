import React from 'react';

const Input = ({ label, error, className = '', ...props }) => {
    return (
        <div className={`space-y-1 ${className}`}>
            {label && (
                <label className="block text-sm font-medium text-gray-300">
                    {label}
                </label>
            )}
            <input
                className={`glass-input w-full px-4 py-2 rounded-lg ${error ? 'border-red-500' : ''}`}
                {...props}
            />
            {error && (
                <p className="text-xs text-red-500">{error}</p>
            )}
        </div>
    );
};

export default Input;

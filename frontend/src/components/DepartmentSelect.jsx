import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

export const DEPARTMENT_SUBCATEGORIES = {
  'Water Supply Department': [
    'No water supply',
    'Low water pressure',
    'Irregular water supply',
    'Water leakage',
    'Dirty/contaminated water',
    'Bad smell or unusual water colour',
    'Damaged water pipeline',
    'Water wastage / overflowing public tap',
    'Water supply timing issue',
    'New water connection issue',
    'Other'
  ],
  'Drainage and Sewerage Department': [
    'Drainage blockage',
    'Sewage overflow',
    'Manhole cover missing/damaged',
    'Drainage leakage',
    'Waterlogging due to drainage',
    'Sewer line damage',
    'Bad smell from drainage',
    'Other'
  ],
  'Solid Waste Management Department': [
    'Garbage not collected',
    'Garbage overflowing',
    'Illegal garbage dumping',
    'Public dustbin damaged/missing',
    'Street cleaning required',
    'Dead animal removal',
    'Waste segregation issue',
    'Other'
  ],
  'Property Tax Department': [
    'Incorrect property tax bill',
    'Wrong property assessment',
    'Payment not updated',
    'Duplicate tax demand',
    'Property ownership record correction',
    'Online payment issue',
    'Other'
  ],
  'Building Permission and Town Planning Department': [
    'Unauthorised construction',
    'Construction without permission',
    'Building plan approval delay',
    'Building permission record issue',
    'Illegal building extension',
    'Land-use/zoning complaint',
    'Other'
  ],
  'Roads and Public Works Department': [
    'Road potholes',
    'Damaged road surface',
    'Road repair required',
    'Footpath damaged',
    'Road construction quality issue',
    'Road excavation left unrepaired',
    'Damaged road divider',
    'Other'
  ],
  'Streetlight and Electrical Department': [
    'Streetlight not working',
    'Streetlight flickering',
    'Streetlight pole damaged',
    'Streetlight missing',
    'Public area lighting issue',
    'Exposed/damaged municipal electrical wiring',
    'Other'
  ],
  'Public Health and Sanitation Department': [
    'Public area unhygienic',
    'Mosquito breeding',
    'Stagnant water',
    'Public toilet cleaning',
    'Foul smell in public area',
    'Sanitation inspection request',
    'Other'
  ],
  'Encroachment and Estate Management Department': [
    'Footpath encroachment',
    'Road encroachment',
    'Illegal street vending obstruction',
    'Public land encroachment',
    'Illegal occupation of municipal property',
    'Obstruction of public passage',
    'Other'
  ],
  'Garden and Parks Department': [
    'Park maintenance required',
    'Damaged playground equipment',
    'Damaged benches',
    'Tree maintenance',
    'Fallen tree/branch',
    'Garden waste not collected',
    'Public garden cleanliness',
    'Other'
  ],
  'Fire and Emergency Services Department': [
    'Fire safety inspection request',
    'Fire safety equipment issue',
    'Fire hydrant maintenance',
    'Emergency access obstruction',
    'Fire safety compliance complaint',
    'Other'
  ],
  'Birth and Death Registration Department': [
    'Birth certificate application issue',
    'Death certificate application issue',
    'Certificate correction',
    'Certificate delayed',
    'Record not found',
    'Duplicate certificate request',
    'Other'
  ],
  'Trade Licence and Market Department': [
    'New trade licence issue',
    'Licence renewal issue',
    'Licence application delay',
    'Incorrect licence details',
    'Unlicensed commercial activity',
    'Municipal market maintenance',
    'Market cleanliness',
    'Other'
  ],
  'Parking and Traffic Management Department': [
    'Illegal parking',
    'Public parking facility issue',
    'Parking obstruction',
    'Damaged parking signage',
    'Parking area maintenance',
    'Unauthorised use of municipal parking',
    'Other'
  ]
};

export const MUNICIPAL_DEPARTMENTS = Object.keys(DEPARTMENT_SUBCATEGORIES);

/**
 * Searchable, keyboard-accessible combobox for selecting a department or sub-category.
 */
export default function DepartmentSelect({
  id = 'department-search',
  options = MUNICIPAL_DEPARTMENTS,
  value,
  onChange,
  placeholder = 'Search or select municipal department...',
  emptyMessage = 'No matching municipal department found',
  clearLabel = 'Clear selected department',
  toggleLabel = 'Toggle department list',
  isLoading = false,
  errorMessage = '',
  onRetry = null,
  loadingLabel = 'Loading municipal departments...',
  retryLabel = 'Retry',
  disabled = false
}) {
  const isDisabled = disabled || isLoading || Boolean(errorMessage);
  const normalizedOptions = useMemo(
    () =>
      options.map((option) =>
        typeof option === 'string'
          ? { value: option, label: option }
          : { value: option.value, label: option.label }
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find((option) => option.value === value);
  const selectedLabel = selectedOption ? selectedOption.label : '';

  const [query, setQuery] = useState(selectedLabel);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();

  useEffect(() => {
    setQuery(selectedLabel);
    setActiveIndex(0);
  }, [selectedLabel, normalizedOptions]);

  useEffect(() => {
    if (isOpen && optionRefs.current[activeIndex]) {
      optionRefs.current[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setQuery(selectedLabel);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [selectedLabel]);

  const normalizedQuery = query.trim().toLowerCase();
  const isShowingAll = isOpen && Boolean(value) && query === selectedLabel;
  const filteredOptions = isShowingAll || !normalizedQuery
    ? normalizedOptions
    : normalizedOptions.filter(
        (option) =>
          option.label.toLowerCase().includes(normalizedQuery) ||
          option.value.toLowerCase().includes(normalizedQuery)
      );

  const selectOption = (option) => {
    if (isDisabled) return;
    onChange(option.value);
    setQuery(option.label);
    setIsOpen(false);
    setActiveIndex(0);
  };

  const clearSelection = () => {
    if (isDisabled) return;
    onChange('');
    setQuery('');
    setIsOpen(true);
    setActiveIndex(0);
  };

  const handleKeyDown = (event) => {
    if (isDisabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
        return;
      }
      if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(Math.max(filteredOptions.length - 1, 0));
        return;
      }
      if (filteredOptions.length > 0) {
        setActiveIndex((prev) =>
          (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      }
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      if (filteredOptions[activeIndex]) {
        selectOption(filteredOptions[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setQuery(selectedLabel);
    }
  };

  const activeOptionId =
    !isDisabled && isOpen && filteredOptions[activeIndex]
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  return (
    <div className="dept-select" ref={containerRef}>
      <div className="dept-input-wrap">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={!isDisabled && isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          aria-busy={isLoading}
          disabled={isDisabled}
          value={isLoading ? '' : query}
          title={selectedLabel || undefined}
          placeholder={isLoading ? loadingLabel : placeholder}
          onFocus={() => {
            if (isDisabled) return;
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onChange={(event) => {
            if (isDisabled) return;
            const nextValue = event.target.value;
            setQuery(nextValue);
            setIsOpen(true);
            setActiveIndex(0);
            if (value && nextValue !== selectedLabel) {
              onChange('');
            }
          }}
          onKeyDown={handleKeyDown}
        />

        {(query || value) && !isDisabled ? (
          <button
            type="button"
            className="dept-clear-btn"
            aria-label={clearLabel}
            onClick={clearSelection}
          >
            ×
          </button>
        ) : (
          <button
            type="button"
            className="dept-toggle-btn"
            aria-label={toggleLabel}
            disabled={isDisabled}
            onClick={() => {
              if (!isDisabled) setIsOpen((prev) => !prev);
            }}
          >
            ▾
          </button>
        )}
      </div>

      {isLoading && (
        <small className="field-hint" role="status">
          {loadingLabel}
        </small>
      )}

      {errorMessage && (
        <div
          className="form-error-banner"
          role="alert"
          style={{ marginTop: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}
        >
          <span>{errorMessage}</span>
          {typeof onRetry === 'function' && (
            <button
              type="button"
              className="tracking-clear-btn"
              onClick={onRetry}
            >
              {retryLabel}
            </button>
          )}
        </div>
      )}

      {!isDisabled && isOpen && (
        <ul id={listboxId} role="listbox" className="dept-dropdown">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <li
                  key={option.value}
                  id={`${listboxId}-option-${index}`}
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  className={`dept-option${isActive ? ' active' : ''}${isSelected ? ' selected' : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    selectOption(option);
                  }}
                >
                  <span>{option.label}</span>
                  {isSelected && <span className="dept-check">✓</span>}
                </li>
              );
            })
          ) : (
            <li className="dept-empty">{emptyMessage}</li>
          )}
        </ul>
      )}
    </div>
  );
}

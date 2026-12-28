import type { CustomField } from '../domain/types';
import { IconButton } from '../ui/Button';
import { Tag } from '../ui/Tag';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PencilIcon,
  TrashIcon,
} from '../ui/icons';
import { FIELD_TYPE_LABELS, formatConditionSentence } from './fieldMeta';

export interface FieldRowProps {
  field: CustomField;
  allFields: readonly CustomField[];
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function FieldRow({
  field,
  allFields,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onEdit,
  onDelete,
}: FieldRowProps) {
  return (
    <li className="field-row">
      <div className="field-row__main">
        <div className="field-row__title-row">
          <span className="field-row__label">{field.label}</span>
          <Tag tone="cyan">{FIELD_TYPE_LABELS[field.type]}</Tag>
          {field.required ? <Tag tone="accent">Required</Tag> : null}
        </div>
        {field.condition ? (
          <p className="field-row__condition">
            {formatConditionSentence(field.condition, allFields)}
          </p>
        ) : null}
      </div>

      <div className="field-row__actions">
        <IconButton
          label={`Move ${field.label} up`}
          icon={<ArrowUpIcon size={16} />}
          disabled={isFirst}
          onClick={onMoveUp}
        />
        <IconButton
          label={`Move ${field.label} down`}
          icon={<ArrowDownIcon size={16} />}
          disabled={isLast}
          onClick={onMoveDown}
        />
        <IconButton
          label={`Edit ${field.label}`}
          icon={<PencilIcon size={16} />}
          onClick={onEdit}
        />
        <IconButton
          label={`Delete ${field.label}`}
          icon={<TrashIcon size={16} />}
          tone="danger"
          onClick={onDelete}
        />
      </div>
    </li>
  );
}

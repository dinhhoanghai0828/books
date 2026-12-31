import { DollarOutlined } from '@ant-design/icons';
import { Button, InputNumber } from 'antd';
import { formatMoney } from './format';

// Goi y them 3, 6, 9 so 0 vao so dang go
const MULTIPLIERS = [1_000, 1_000_000, 1_000_000_000];

interface Props {
  id?: string;
  value?: number;
  onChange?: (value: number | null) => void;
  max?: number;
}

// O nhap tien dung trong Form.Item: co dau cham ngan cach va nut goi y
const MoneyInput = ({ id, value, onChange, max = 9999999999999 }: Props) => {
  const suggestions = value ? MULTIPLIERS.map((times) => value * times).filter((amount) => amount <= max) : [];
  return (
    <>
      <InputNumber<number>
        id={id}
        className="fn-full"
        prefix={<DollarOutlined />}
        addonAfter="đ"
        inputMode="numeric"
        precision={0}
        max={max}
        value={value}
        onChange={onChange}
        formatter={(input) => `${input ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
        parser={(input) => Number((input ?? '').replace(/\D/g, ''))}
      />
      {suggestions.length > 0 && (
        <div className="fn-suggest">
          {suggestions.map((amount) => (
            <Button key={amount} size="small" shape="round" onClick={() => onChange?.(amount)}>
              {formatMoney(amount)}
            </Button>
          ))}
        </div>
      )}
    </>
  );
};

export default MoneyInput;

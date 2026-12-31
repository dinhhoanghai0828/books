// Moi nghia nam trong 1 o rieng cho de phan biet
const Meanings = ({ list, max }: { list: string[]; max: number }) => (
  <span className="vc-chips">
    {list.slice(0, max).map((meaning) => (
      <span key={meaning} className="vc-chip">
        {meaning}
      </span>
    ))}
  </span>
);

export default Meanings;

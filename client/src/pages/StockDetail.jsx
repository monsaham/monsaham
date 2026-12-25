import { useParams } from 'react-router-dom';

function StockDetail() {
  const { symbol } = useParams();

  return (
    <main>
      <h1>Stock Detail</h1>
      <p>{symbol}</p>
    </main>
  );
}

export default StockDetail;

import axios from "axios";
import { useEffect, useRef, useState } from "react";

export default function Receipt({ billId }) {

    const [data, setData] = useState(null);
    const printRef = useRef();

    useEffect(() => {
        const fetchReceipt = async () => {
            try {
                const res = await axios.get(`${import.meta.env.VITE_API_URL}/patients/receipts/${billId}`);
                setData(res.data.data);
                // console.log(res.data.data);
                
            } catch (error) {
                console.error("Failed to fetch receipt:", error);
            }
        };

        if (billId) {
            fetchReceipt();
        }
    }, [billId]);

    const handlePrint = () => {
        const printContents = printRef.current.innerHTML;
        const win = window.open("", "_blank", "width=800,height=900");
        win.document.write(`
      <html><head><title>Receipt</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #333; padding: 6px 10px; text-align: left; }
        .center { text-align: center; }
        .bold { font-weight: bold; }
      </style></head>
      <body>${printContents}</body></html>
    `);
        win.document.close();
        win.focus();
        win.print();
    };

    if (!data) return <p>Loading receipt...</p>;

    return (
        <div>
            <div ref={printRef}>
                <h2 className="center">{data.hospital_name}</h2>
                <p className="center">{data.hospital_address}</p>
                <p className="center">Phone No.: {data.hospital_phone}</p>

                <h3 className="center bold">CASH - O.P. FEE RECEIPT</h3>

                <table>
                    <tbody>
                        <tr><td>UMR No.</td><td>{data.umr_no}</td>
                            <td>Date</td><td>{new Date(data.bill_date).toLocaleString()}</td></tr>
                        <tr><td>Pat No.</td><td className="bold">{data.patient_number}</td>
                            <td>Age / Sex</td><td>{data.age} / {data.gender}</td></tr>
                        <tr><td>Pat Name</td><td>{data.first_name} {data.last_name}</td>
                            <td>Department</td><td>{data.department_name}</td></tr>
                        <tr><td>Consult Doctor</td><td>{data.doctor_name}</td>
                            <td>Token</td><td>{data.token_number}</td></tr>
                        <tr><td colSpan={2}></td>
                            <td>Valid Upto</td><td>{data.valid_upto}</td></tr>
                        <tr><td colSpan={2}></td>
                            <td>Address</td><td>{data.city}</td></tr>
                    </tbody>
                </table>

                <table>
                    <thead>
                        <tr><th>S No</th><th>Service Name</th><th>Charges</th><th>Amount</th></tr>
                    </thead>
                    <tbody>
                        {data.items.map((it) => (
                            <tr key={it.s_no}>
                                <td>{it.s_no}</td>
                                <td>{it.service_name}</td>
                                <td>{it.charge_description}</td>
                                <td>{Number(it.amount).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <p>Received in thanks from Ms.{data.first_name} sum of Rs.{Number(data.total_amount).toFixed(2)}/-</p>
                <p>Amount in Words: {data.amount_in_words}</p>
                <p>Mode of payment: {data.payment_mode}</p>

                <p>Prepared By: {data.prepared_by_name}</p>
            </div>

            <button onClick={handlePrint}>Print Receipt</button>
        </div>
    );
}
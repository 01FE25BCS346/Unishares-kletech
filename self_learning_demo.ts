import express, { type Request, type Response } from 'express';

const app = express();

interface AcademicResource {
  id: number;
  title: string;
  category: 'Books' | 'Lab Gear' | 'Electronics';
  available: boolean;
}

class ResourceNotFoundError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 404) {
    super(message);
    this.name = 'ResourceNotFoundError';
    this.statusCode = statusCode;
  }
}

const catalog: AcademicResource[] = [
  { id: 101, title: 'Engineering Drafter', category: 'Lab Gear', available: true },
  { id: 102, title: 'Operating Systems (Galvin)', category: 'Books', available: false },
];

function fetchResourceById(id: number): Promise<AcademicResource> {
  return new Promise((resolve, reject) => {
    if (Number.isNaN(id) || id <= 0) {
      reject(new ResourceNotFoundError('ID must be a positive number.', 400));
      return;
    }
    const found = catalog.find((item) => item.id === id);
    if (!found) reject(new ResourceNotFoundError(`Resource ${id} not found.`, 404));
    else resolve(found);
  });
}

app.get('/api/demo/resource/:id', async (req: Request, res: Response) => {
  try {
    const resource: AcademicResource = await fetchResourceById(Number(req.params.id));
    res.status(200).json({ success: true, data: resource });
  } catch (err: unknown) {
    if (err instanceof ResourceNotFoundError) {
      res.status(err.statusCode).json({ success: false, errorType: err.name, message: err.message });
    } else {
      res.status(500).json({ success: false, errorType: 'InternalServerError', message: 'Unexpected error.' });
    }
  } finally {
    console.log(`[Audit] Checked ID: ${req.params.id}`);
  }
});

app.listen(4000, () => console.log('Demo running on http://localhost:4000'));

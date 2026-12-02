import { Pipe, PipeTransform } from '@angular/core';

// Displays an order status without underscores, e.g. "in_transit" -> "in transit".
// Display only: the raw status value sent to the backend is unchanged.
@Pipe({ name: 'statusLabel', standalone: true })
export class StatusLabelPipe implements PipeTransform {
  transform(status: string | null | undefined): string {
    return (status ?? '').replace(/_/g, ' ');
  }
}


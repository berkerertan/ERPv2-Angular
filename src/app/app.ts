import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ModalGuardService } from './core/services/modal-guard.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet></router-outlet>',
  styles: [':host { display: block; }']
})
export class AppComponent implements OnInit {
  private readonly modalGuard = inject(ModalGuardService);

  ngOnInit(): void {
    this.modalGuard.init();
  }
}

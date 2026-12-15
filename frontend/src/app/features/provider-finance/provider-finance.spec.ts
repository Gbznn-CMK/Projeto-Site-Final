import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProviderFinance } from './provider-finance';

describe('ProviderFinance', () => {
  let component: ProviderFinance;
  let fixture: ComponentFixture<ProviderFinance>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProviderFinance],
    }).compileComponents();

    fixture = TestBed.createComponent(ProviderFinance);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

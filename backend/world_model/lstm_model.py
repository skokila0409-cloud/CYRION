"""
PyTorch LSTM World Model — learns P(Sₜ₊₁ | Sₜ)
"""
import torch
import torch.nn as nn

STATE_DIM = 8  # number of features in normalized state vector
HIDDEN_DIM = 64
NUM_LAYERS = 2


class LSTMWorldModel(nn.Module):
    """
    LSTM-based world model that predicts the next network state vector
    given the current one. Input/output: normalized state vectors of dim STATE_DIM.
    """

    def __init__(self, state_dim: int = STATE_DIM, hidden_dim: int = HIDDEN_DIM, num_layers: int = NUM_LAYERS):
        super().__init__()
        self.state_dim = state_dim
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers

        self.lstm = nn.LSTM(state_dim, hidden_dim, num_layers, batch_first=True, dropout=0.2)
        self.fc_state = nn.Linear(hidden_dim, state_dim)
        self.fc_prob = nn.Linear(hidden_dim, 1)  # threat probability head
        self.sigmoid = nn.Sigmoid()

    def forward(self, x: torch.Tensor, hidden=None):
        """
        x: (batch, seq_len, state_dim)
        Returns: (next_state, threat_prob, hidden)
        """
        out, hidden = self.lstm(x, hidden)
        last = out[:, -1, :]
        next_state = self.fc_state(last)
        threat_prob = self.sigmoid(self.fc_prob(last))
        return next_state, threat_prob, hidden

    def predict_step(self, state_vec: torch.Tensor, hidden=None):
        """Single-step prediction for rollout."""
        x = state_vec.unsqueeze(0).unsqueeze(0)  # (1, 1, state_dim)
        next_state, prob, hidden = self.forward(x, hidden)
        return next_state.squeeze(0), prob.squeeze(0), hidden
